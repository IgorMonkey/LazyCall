import { acquireMicrophone, minimumSpeechSeconds, speechRms } from "./capture";
import type { SourceRole } from "../shared";

export type Signal = "waiting" | "active" | "silent" | "denied" | "missing" | "busy" | "ended" | "muted" | "failed" | "timeout";
export interface Reading { signal: Signal; level: number }
export type Signals = Record<SourceRole, Reading>;

export const waiting = (): Signals => ({ self: { signal: "waiting", level: 0 }, remote: { signal: "waiting", level: 0 } });

function failure(reason: unknown): Signal {
  if (!(reason instanceof DOMException)) return "failed";
  switch (reason.name) {
    case "NotAllowedError": case "SecurityError": return "denied";
    case "NotFoundError": case "OverconstrainedError": return "missing";
    case "NotReadableError": case "AbortError": return "busy";
    default: return "failed";
  }
}

// This path has no recorder, worklet, frame sampler or meeting IPC.
export function checkSound(micId: string, windowId: string, report: (values: Signals, seconds: number) => void) {
  const values = waiting();
  const tracks = new Set<MediaStreamTrack>();
  const sample = new Map<SourceRole, () => Reading>();
  const until = performance.now() + 10000;
  let context: AudioContext | undefined;
  let stopped = false;
  let token: string | undefined;

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    window.removeEventListener("pagehide", stop);
    tracks.forEach(track => track.stop());
    sample.clear();
    void context?.close().catch(() => {});
    if (token) void window.callme.finishMicrophone(token).catch(() => {});
  }
  function update() {
    if (stopped) return;
    const remaining = Math.max(0, Math.ceil((until - performance.now()) / 1000));
    sample.forEach((read, source) => { values[source] = read(); });
    const final = !remaining || [values.self, values.remote].every(({ signal }) =>
      signal !== "waiting" && signal !== "active" && signal !== "silent" && signal !== "muted");
    if (final) {
      stop();
      for (const reading of Object.values(values)) {
        if (reading.signal === "waiting") reading.signal = "timeout";
        reading.level = 0;
      }
    }
    report({ ...values }, final ? 0 : remaining);
  }
  async function attach(source: SourceRole, request: () => Promise<MediaStream>) {
    let track: MediaStreamTrack | undefined;
    try {
      const stream = await request();
      track = stream.getAudioTracks()[0];
      // getDisplayMedia requires video. Stop it immediately without sampling a frame.
      for (const candidate of stream.getTracks()) {
        if (stopped || candidate !== track) candidate.stop();
        else tracks.add(candidate);
      }
      if (stopped) return;
      if (!track) { values[source] = { signal: "missing", level: 0 }; return; }
      const input = track;
      const audio = context ??= new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(new MediaStream([track])).connect(analyser);
      await audio.resume();
      if (stopped) return;
      const data = new Float32Array(analyser.fftSize);
      let detected = false, consecutive = 0;
      sample.set(source, () => {
        if (input.readyState === "ended") return { signal: "ended", level: 0 };
        if (input.muted) { consecutive = 0; return { signal: "muted", level: 0 }; }
        analyser.getFloatTimeDomainData(data);
        let energy = 0;
        for (const value of data) energy += value * value;
        const rms = Math.sqrt(energy / data.length);
        consecutive = rms > speechRms ? consecutive + 1 : 0;
        detected ||= consecutive * 0.1 >= minimumSpeechSeconds;
        return { signal: detected ? "active" : "silent", level: Math.min(1, rms * 10) };
      });
    } catch (reason) {
      if (track) { track.stop(); tracks.delete(track); }
      values[source] = { signal: failure(reason), level: 0 };
    }
  }
  const timer = window.setInterval(update, 100);
  window.addEventListener("pagehide", stop);
  void window.callme.prepareMicrophone(windowId).then(grant => {
    if (stopped) { void window.callme.finishMicrophone(grant).catch(() => {}); return; }
    token = grant;
    void attach("self", () => acquireMicrophone(micId));
    void attach("remote", () => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: true }));
  }).catch(() => {
    values.self = values.remote = { signal: "failed", level: 0 };
    update();
  });
  return stop;
}