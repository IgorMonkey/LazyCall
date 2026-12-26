import type { CaptureInterruption, SourceRole } from "../shared";
import { bufferScreen, recordScreenClip } from "./screen-clip";

export const speechRms = 0.008;
export const minimumSpeechSeconds = 0.18;

interface Callbacks {
  level(source: SourceRole, level: number): void;
  framesEnabled(): boolean;
  burstActive?(): boolean;
  frame(dataUrl: string, atMs: number, manual?: boolean, burst?: string): void;
  problem(message: string, severity?: "info" | "error"): void;
  interrupted(reason: CaptureInterruption): void;
}

function defaultRoute(devices: MediaDeviceInfo[], kind: MediaDeviceKind) {
  const route = devices.find(device => device.kind === kind && device.deviceId === "default");
  return route?.groupId || route?.label || "";
}
export function acquireMicrophone(micId: string) {
  return navigator.mediaDevices.getUserMedia({ audio: {
    ...(micId ? { deviceId: { exact: micId } } : {}),
    echoCancellation: false, noiseSuppression: true, autoGainControl: false
  }, video: false });
}

export class Capture {
  private streams: MediaStream[] = [];
  private contexts: AudioContext[] = [];
  private nodes: AudioWorkletNode[] = [];
  // Keep the entire input chain alive while suspended, including the per-source
  // MediaStream (its underlying tracks alone do not retain the Web Audio source).
  private inputs: { source: MediaStreamAudioSourceNode; mute: GainNode }[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private video: HTMLVideoElement | null = null;
  private lastSeriesMs: number | null = null;
  private clip?: ReturnType<typeof recordScreenClip>;
  private replay?: ReturnType<typeof bufferScreen>;
  private readonly listeners = new AbortController();
  private ready = false;
  private failed?: CaptureInterruption;
  private microphone = "";
  private defaultMicrophone = "";
  private output = "";
  private stopped = true;
  private paused = false;
  private pausing = false;
  private resetters: (() => void)[] = [];
  constructor(private callbacks: Callbacks, private readonly sessionId: string, private readonly anchor: number) {}
  private async acquire(request: Promise<MediaStream>) {
    const stream = await request;
    if (this.stopped) {
      stream.getTracks().forEach(track => track.stop());
      throw new Error("Запись прервана");
    }
    this.streams.push(stream);
    return stream;
  }
  get interruption() { return this.failed; }
  // Preview borrows the existing screen track. Never pass the loopback track
  // to a playback element or request an additional screen capture.
  get previewTrack() {
    if (!this.ready || this.stopped || this.paused || this.pausing || this.failed) return;
    return (this.video?.srcObject as MediaStream | null)?.getVideoTracks()[0];
  }
  private interrupt(reason: CaptureInterruption) {
    if (this.stopped || this.failed) return;
    this.failed = reason;
    this.clearReplay();
    this.paused = true;
    if (this.ready) this.callbacks.interrupted(reason);
  }
  devicesChanged(devices: MediaDeviceInfo[]) {
    if (!this.ready || this.stopped || this.failed) return;
    if ((this.microphone && !devices.some(d => d.kind === "audioinput" && d.deviceId === this.microphone))
        || (this.defaultMicrophone && this.defaultMicrophone !== defaultRoute(devices, "audioinput"))) this.interrupt("microphone");
    else if (this.output && this.output !== defaultRoute(devices, "audiooutput")) this.interrupt("output");
  }
  async start(micId: string) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.open(micId),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Время подключения истекло")), 12000);
        })
      ]);
    } catch (error) {
      await this.stop();
      throw error;
    } finally { clearTimeout(timer); }
  }
  private async open(micId: string) {
    this.stopped = false;
    this.paused = false;
    this.pausing = false;
    let setup: "microphone" | "display" = "microphone";
    try {
      const mic = await this.acquire(acquireMicrophone(micId));
      const micTrack = mic.getAudioTracks()[0];
      const actualDevice = micTrack?.getSettings().deviceId;
      if (!micTrack || (micId && actualDevice !== micId)) throw new Error("Выбранный микрофон больше недоступен. Обновите список устройств и выберите микрофон снова.");
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (this.stopped) return;
      this.microphone = actualDevice && actualDevice !== "default" && devices.some(d => d.kind === "audioinput" && d.deviceId === actualDevice) ? actualDevice : "";
      this.defaultMicrophone = micId ? "" : defaultRoute(devices, "audioinput");
      this.output = defaultRoute(devices, "audiooutput");
      setup = "display";
      const screen = await this.acquire(navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 3 }, audio: true }));
      if (!screen.getAudioTracks().length) this.interrupt("audio");
      if (!screen.getVideoTracks().length) this.interrupt("window");
      if (this.failed) return;
      await this.attach(new MediaStream(mic.getAudioTracks()), "self");
      if (this.stopped) return;
      await this.attach(new MediaStream(screen.getAudioTracks()), "remote");
      if (this.stopped) return;
      this.video = document.createElement("video");
      this.video.muted = true;
      this.video.srcObject = screen;
      await this.video.play();
      if (this.stopped) return;
      this.watchTrack(micTrack, "microphone");
      for (const track of screen.getAudioTracks()) this.watchTrack(track, "audio");
      for (const track of screen.getVideoTracks()) this.watchTrack(track, "window");
    } catch (e) {
      if (!(e instanceof DOMException)) throw e;
      const display = setup === "display";
      const messages: Record<string, string> = display ? {
        NotAllowedError: "Разрешите захват окна или экрана и повторите попытку.",
        NotFoundError: "Не удалось найти источник созвона. Обновите список окон и выберите его снова.",
        OverconstrainedError: "Выбранный источник созвона больше недоступен. Обновите список окон и выберите его снова.",
        NotReadableError: "Источник созвона занят другим приложением. Закройте захват в другом приложении и повторите попытку."
      } : {
        NotAllowedError: "Разрешите доступ к микрофону и повторите попытку.",
        NotFoundError: "Не найден микрофон. Обновите список устройств и выберите микрофон снова.",
        OverconstrainedError: "Выбранный микрофон больше недоступен. Обновите список устройств и выберите микрофон снова.",
        NotReadableError: "Микрофон занят другим приложением. Закройте его в другом приложении и повторите попытку."
      };
      throw messages[e.name] ? new Error(messages[e.name]) : e;
    }
  }
  activate() {
    if (this.stopped || this.failed) return false;
    this.ready = true;
    this.sampleFrames();
    return true;
  }
  private watchTrack(track: MediaStreamTrack, reason: CaptureInterruption) {
    const options = { signal: this.listeners.signal };
    track.addEventListener("mute", () => {
      if (!this.paused) this.interrupt(reason);
      else if (reason === "microphone") this.callbacks.problem("Микрофон временно отключён.");
    }, options);
    track.addEventListener("unmute", () => {
      if (this.paused && reason === "microphone") this.callbacks.problem("Микрофон снова передаёт звук.", "info");
    }, options);
    track.addEventListener("ended", () => this.interrupt(reason), options);
    if (track.readyState === "ended" || track.muted) this.interrupt(reason);
  }
  private async attach(stream: MediaStream, source: SourceRole) {
    const context = new AudioContext();
    this.contexts.push(context);
    await context.audioWorklet.addModule(new URL("./pcm-worklet.js", import.meta.url).href);
    if (this.stopped) return;
    const node = new AudioWorkletNode(context, "callme-pcm");
    this.nodes.push(node);
    let pieces: Float32Array[] = [], count = 0, silence = 0, speech = 0;
    let startMs = performance.now() - this.anchor;
    let tail: Float32Array[] = [];
    const reset = () => { pieces = []; count = 0; speech = 0; silence = 0; tail = []; startMs = performance.now() - this.anchor; };
    this.resetters.push(reset);
    const send = () => {
      if (!count) return;
      if (speech >= context.sampleRate * minimumSpeechSeconds) {
        const combined = new Float32Array(count);
        let offset = 0;
        for (const p of pieces) { combined.set(p, offset); offset += p.length; }
        const pcm = resampleTo16k(combined, context.sampleRate);
        window.callme.audio(source, startMs, startMs + count / context.sampleRate * 1000, pcm.buffer as ArrayBuffer, this.sessionId);
      }
      reset();
    };
    node.port.onmessage = event => {
      if (event.data.flushed) { send(); return; }
      const { samples, rms } = event.data as { samples: Float32Array; rms: number };
      if (!this.ready || this.paused) { reset(); return; }
      this.callbacks.level(source, Math.min(1, rms * 7));
      const voiced = rms > speechRms;
      if (count === 0 && !voiced) { tail.push(samples); if (tail.length > 3) tail.shift(); return; }
      if (!count) {
        const preroll = tail.reduce((n, p) => n + p.length, 0);
        startMs = Math.max(0, performance.now() - this.anchor - (preroll + samples.length) / context.sampleRate * 1000);
        pieces.push(...tail); count += preroll; tail = [];
      }
      pieces.push(samples); count += samples.length;
      if (voiced) { speech += samples.length; silence = 0; } else silence += samples.length;
      // MVP: phrase chunks after a pause, or at 8 seconds; no fake word-by-word partials.
      if (silence > context.sampleRate * 0.6 || count >= context.sampleRate * 8) send();
    };
    const input = context.createMediaStreamSource(stream);
    input.connect(node);
    const mute = context.createGain();
    this.inputs.push({ source: input, mute });
    mute.gain.value = 0;
    node.connect(mute).connect(context.destination);
    await context.resume();
  }
  private sampleFrames() {
    if (this.stopped || this.paused || this.timer) return;
    const canvas = document.createElement("canvas");
    const tiny = document.createElement("canvas");
    tiny.width = 32; tiny.height = 18;
    const tinyCtx = tiny.getContext("2d", { willReadFrequently: true })!;
    let previous: Uint8ClampedArray | null = null;
    let lastSent = -2000;
    this.lastSeriesMs = null;
    this.timer = setInterval(() => {
      const video = this.video;
      if (this.stopped || this.paused || this.clip || this.replay || !video || !video.videoWidth || this.callbacks.burstActive?.() || !this.callbacks.framesEnabled()) return;
      tinyCtx.drawImage(video, 0, 0, 32, 18);
      const pixels = tinyCtx.getImageData(0, 0, 32, 18).data;
      // Start automatic change detection from the screen at the end of the
      // series. Do not recapture its last slide as fresh assistant context.
      if (this.lastSeriesMs !== null) {
        previous = pixels;
        lastSent = this.lastSeriesMs;
        this.lastSeriesMs = null;
        return;
      }
      let difference = previous ? 0 : 255;
      if (previous) { for (let i = 0; i < pixels.length; i += 4) difference += Math.abs(pixels[i] - previous[i]); difference /= 32 * 18; }
      const atMs = performance.now() - this.anchor;
      if (difference < 3 || atMs - lastSent < 2000) return;
      previous = pixels.slice();
      lastSent = atMs;
      const scale = Math.min(1, 1280 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
      this.callbacks.frame(canvas.toDataURL("image/jpeg", 0.75), atMs);
    }, 500);
  }
  enableReplay(onSeconds: (value: number) => void, onError: () => void) {
    const video = this.video;
    if (this.replay || this.clip || this.paused || this.pausing || this.stopped || !this.ready || !video || this.callbacks.burstActive?.()) throw Error();
    this.replay = bufferScreen(video, onSeconds, () => { this.clearReplay(); onError(); });
    const track = (video.srcObject as MediaStream).getVideoTracks()[0];
    void track.applyConstraints({ frameRate: 20 }).catch(() => {});
  }
  clearReplay() {
    if (!this.replay) return;
    this.replay.close();
    this.replay = undefined;
    this.lastSeriesMs = performance.now() - this.anchor;
    const track = (this.video?.srcObject as MediaStream | null)?.getVideoTracks()[0];
    if (track?.readyState === "live") void track.applyConstraints({ frameRate: 3 }).catch(() => {});
  }
  async saveReplay() {
    if (!this.replay || this.paused || this.pausing || this.stopped || this.failed) throw Error();
    const { data, start, durationMs } = this.replay.save();
    return window.callme.saveClip(this.sessionId, start - this.anchor, durationMs, data);
  }
  async recordClip(onFinalizing: () => void) {
    const video = this.video;
    if (this.replay || this.clip || this.paused || this.pausing || this.stopped || !this.ready || !video || this.callbacks.burstActive?.()) throw Error();
    const atMs = performance.now() - this.anchor;
    const track = (video.srcObject as MediaStream).getVideoTracks()[0];
    const clip = recordScreenClip(video, onFinalizing);
    this.clip = clip;
    // Keep the low-rate display capture outside explicit clips. A platform
    // may refuse a higher rate, in which case the clip uses the available fps.
    void track.applyConstraints({ frameRate: 20 }).catch(() => {});
    try {
      const { data, durationMs } = await clip.done;
      if (this.failed) throw Error();
      return await window.callme.saveClip(this.sessionId, atMs, durationMs, data);
    } finally {
      this.lastSeriesMs = performance.now() - this.anchor;
      this.clip = undefined;
      if (track.readyState === "live") void track.applyConstraints({ frameRate: 3 }).catch(() => {});
    }
  }
  stopClip() { this.clip?.stop(); }
  snapshot(burst?: string): boolean {
    const video = this.video;
    if (this.replay || this.clip || !this.ready || this.stopped || this.pausing || this.paused || !video?.videoWidth || !this.callbacks.framesEnabled()) return false;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const atMs = performance.now() - this.anchor;
    if (burst) this.lastSeriesMs = atMs;
    this.callbacks.frame(canvas.toDataURL("image/jpeg", 0.75), atMs, true, burst);
    return true;
  }
  isPaused(): boolean { return this.paused; }
  private async flushNodes() {
    await Promise.all(this.nodes.map(node => new Promise<void>(resolve => {
      const old = node.port.onmessage;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true; clearTimeout(timer);
        if (node.port.onmessage === handler) node.port.onmessage = old;
        resolve();
      };
      const timer = setTimeout(finish, 350);
      const handler = (event: MessageEvent) => {
        old?.call(node.port, event);
        if (event.data.flushed) finish();
      };
      node.port.onmessage = handler;
      node.port.postMessage("flush");
    })));
  }
  async pause(): Promise<void> {
    if (this.stopped || this.paused || this.pausing) return;
    this.clearReplay();
    this.pausing = true;
    try {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      // Worklet flush is awaited while delivery remains open, so accepted pre-pause speech reaches native before its gate closes.
      await this.flushNodes();
      await Promise.all(this.contexts.map(async context => {
        await context.suspend();
        if (context.state !== "suspended") throw new Error("Не удалось приостановить обработку звука");
      }));
      this.resetters.forEach(reset => reset());
      this.paused = true;
    } catch (error) {
      await Promise.all(this.contexts.map(context => context.suspend().catch(() => {})));
      this.resetters.forEach(reset => reset());
      this.paused = true;
      this.callbacks.problem("Не удалось поставить захват на паузу.");
      throw error;
    } finally { this.pausing = false; }
  }
  async resume(): Promise<void> {
    if (this.stopped || this.failed || !this.paused) return;
    for (const [index, stream] of this.streams.entries()) {
      for (const track of stream.getTracks()) {
        if (track.muted || track.readyState === "ended") {
          this.interrupt(index === 0 ? "microphone" : track.kind === "video" ? "window" : "audio");
          return;
        }
      }
    }
    try {
      await Promise.all(this.contexts.map(async context => {
        await context.resume();
        if (context.state !== "running") throw new Error("Не удалось возобновить обработку звука");
      }));
      this.resetters.forEach(reset => reset());
      if (this.stopped || this.failed) return;
      this.paused = false;
      this.sampleFrames();
    } catch (error) {
      await Promise.all(this.contexts.map(context => context.suspend().catch(() => {})));
      this.paused = true;
      this.callbacks.problem("Не удалось возобновить захват. Он остаётся на паузе.");
      throw error;
    }
  }
  async stop(discardPending = false) {
    if (this.stopped) return;
    this.clearReplay();
    this.stopClip();
    this.stopped = true;
    if (discardPending) this.paused = true;
    this.listeners.abort();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.paused || !this.ready) this.resetters.forEach(reset => reset());
    else await this.flushNodes();
    this.ready = false;
    this.nodes.forEach(node => { node.port.onmessage = null; node.port.close(); node.disconnect(); });
    for (const { source, mute } of this.inputs) { source.disconnect(); mute.disconnect(); }
    this.inputs = [];
    this.streams.forEach(s => s.getTracks().forEach(t => t.stop()));
    await Promise.all(this.contexts.map(c => c.close().catch(() => {})));
    this.streams = []; this.nodes = []; this.contexts = []; this.resetters = [];
    if (this.video) { this.video.pause(); this.video.srcObject = null; }
    this.video = null;
  }
}

export function resampleTo16k(samples: Float32Array, inputRate: number): Int16Array {
  const ratio = inputRate / 16000;
  const output = new Int16Array(Math.floor(samples.length / ratio));
  // Low-pass averaging while downsampling. State resets only at phrase boundaries.
  for (let i = 0; i < output.length; i++) {
    const begin = i * ratio, end = Math.min(samples.length, (i + 1) * ratio);
    let total = 0, weight = 0;
    for (let j = Math.floor(begin); j < Math.ceil(end); j++) {
      const w = Math.min(j + 1, end) - Math.max(j, begin);
      total += samples[j] * w; weight += w;
    }
    const value = Math.max(-1, Math.min(1, total / weight));
    output[i] = Math.round(value * (value < 0 ? 32768 : 32767));
  }
  return output;
}
