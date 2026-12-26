import { MAX_CLIP_BYTES, MAX_CLIP_MS } from "../shared";

const fps = 20;
const mimeType = "video/webm;codecs=vp8";

function clipCanvas(video: HTMLVideoElement) {
  if (!video.videoWidth || !video.videoHeight) throw Error();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / video.videoWidth, 900 / video.videoHeight);
  canvas.width = Math.max(2, 2 * Math.floor(video.videoWidth * scale / 2));
  canvas.height = Math.max(2, 2 * Math.floor(video.videoHeight * scale / 2));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw Error();
  const paint = () => context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return { canvas, paint };
}

// Borrow the chosen video element. A separate bounded canvas stream cannot
// carry microphone or loopback audio and is never connected to the provider.
export function recordScreenClip(video: HTMLVideoElement, onFinalizing: () => void) {
  if (!MediaRecorder.isTypeSupported(mimeType)) throw Error();
  const { canvas, paint } = clipCanvas(video);
  paint();
  const stream = canvas.captureStream(fps);
  const close = () => stream.getTracks().forEach(track => track.stop());
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
  } catch (error) { close(); throw error; }
  const start = performance.now();
  let stopped = 0;
  let failed = false;
  let total = 0;
  const chunks: Blob[] = [];
  let interval: ReturnType<typeof setInterval>;
  let deadline: ReturnType<typeof setTimeout>;
  const stop = () => {
    if (stopped) return;
    stopped = performance.now();
    clearInterval(interval);
    clearTimeout(deadline);
    onFinalizing();
    if (recorder.state !== "inactive") recorder.stop();
    close();
  };
  const done = new Promise<{ data: Uint8Array; durationMs: number }>((resolve, reject) => {
    recorder.ondataavailable = ({ data }) => {
      total += data.size;
      if (total > MAX_CLIP_BYTES) { failed = true; stop(); }
      else if (data.size) chunks.push(data);
    };
    recorder.onerror = () => { failed = true; stop(); reject(Error()); };
    recorder.onstop = () => {
      stop();
      if (failed || !total) return reject(Error());
      const durationMs = Math.max(1, Math.min(MAX_CLIP_MS, Math.round(stopped - start)));
      void new Blob(chunks).arrayBuffer().then(buffer => resolve({ data: new Uint8Array(buffer), durationMs }), reject);
    };
    try {
      recorder.start(500);
      interval = setInterval(() => {
        if (performance.now() - start >= MAX_CLIP_MS) return stop();
        try { paint(); } catch { failed = true; stop(); }
      }, 1000 / fps);
      deadline = setTimeout(stop, MAX_CLIP_MS);
      paint();
    } catch (error) { failed = true; stop(); reject(error); }
  });
  return { stop, done };
}

// A single VP8 track and one cluster. WebM uses signed, relative milliseconds
// in SimpleBlock. Our 10 s limit fits without splitting the cluster or seeking
// back to rewrite timestamps. Encoded payloads are copied only on explicit save.
function replayWebM(chunks: EncodedVideoChunk[], width: number, height: number, durationMs: number, bytes: number) {
  const info = [
    0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40, // 1 ms timestamp scale
    0x4d, 0x80, 0x88, ...new TextEncoder().encode("LazyCall"),
    0x57, 0x41, 0x88, ...new TextEncoder().encode("LazyCall"),
    0x44, 0x89, 0x88
  ];
  const duration = new Uint8Array(8);
  new DataView(duration.buffer).setFloat64(0, durationMs);
  const track = [
    0xd7, 0x81, 1, 0x73, 0xc5, 0x81, 1, 0x83, 0x81, 1,
    0x86, 0x85, ...new TextEncoder().encode("V_VP8"),
    0xe0, 0x88, 0xb0, 0x82, width >> 8, width & 255, 0xba, 0x82, height >> 8, height & 255
  ];
  const header = [
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 0x42, 0xf7, 0x81, 1, 0x42, 0xf2, 0x81, 4,
    0x42, 0xf3, 0x81, 8, 0x42, 0x82, 0x84, ...new TextEncoder().encode("webm"), 0x42, 0x87, 0x81, 4, 0x42, 0x85, 0x81, 2,
    0x18, 0x53, 0x80, 0x67, 1, 255, 255, 255, 255, 255, 255, 255, // streaming segment
    0x15, 0x49, 0xa9, 0x66, 0x80 + info.length + duration.length, ...info, ...duration,
    0x16, 0x54, 0xae, 0x6b, 0x82 + track.length, 0xae, 0x80 + track.length, ...track,
    0x1f, 0x43, 0xb6, 0x75, 1, 0, 0, 0, 0, 0, 0, 0, 0xe7, 0x81, 0
  ];
  const data = new Uint8Array(header.length + bytes);
  data.set(header);
  const writer = new DataView(data.buffer);
  writer.setUint32(header.length - 7, bytes + 3);
  let offset = header.length;
  for (const chunk of chunks) {
    data[offset] = 0xa3;
    writer.setUint32(offset + 1, 0x10000000 + 4 + chunk.byteLength);
    data[offset + 5] = 0x81;
    writer.setInt16(offset + 6, Math.round((chunk.timestamp - chunks[0].timestamp) / 1000));
    data[offset + 8] = chunk.type === "key" ? 0x80 : 0;
    chunk.copyTo(data.subarray(offset + 9));
    offset += 9 + chunk.byteLength;
  }
  return data;
}

// Discard complete prediction groups. Retaining delta frames whose key frame
// has expired would both overstate the available time and corrupt playback.
export function bufferScreen(video: HTMLVideoElement, onSeconds: (seconds: number) => void, onError: () => void) {
  const { canvas, paint } = clipCanvas(video);
  const chunks: EncodedVideoChunk[] = [];
  let bytes = 0, lastKey = -Infinity, shown = 0;
  let closed = false;
  let timer: ReturnType<typeof setInterval>;
  function trim(now: number) {
    while (chunks.length && (chunks[0].timestamp / 1000 < now - MAX_CLIP_MS ||
      bytes > MAX_CLIP_BYTES - 256 || chunks[0].type !== "key")) bytes -= chunks.shift()!.byteLength + 9;
  }
  function close() {
    closed = true;
    clearInterval(timer);
    if (encoder.state !== "closed") encoder.close();
    chunks.length = 0;
    canvas.width = canvas.height = 0;
  }
  function fail() { if (!closed) { close(); onError(); } }
  const encoder = new VideoEncoder({
    error: fail,
    output(chunk) {
      if (closed) return;
      chunks.push(chunk);
      bytes += chunk.byteLength + 9;
      trim(performance.now());
    }
  });
  const tick = () => {
    if (closed) return;
    try {
      const now = performance.now();
      trim(now);
      const seconds = chunks.length > 1 ? Math.ceil((now - chunks[0].timestamp / 1000) / 1000) : 0;
      if (shown !== seconds) { shown = seconds; onSeconds(seconds); }
      if (encoder.encodeQueueSize >= 2) return;
      paint();
      const frame = new VideoFrame(canvas, { timestamp: Math.floor(now * 1000) });
      const keyFrame = now - lastKey >= 500;
      try { encoder.encode(frame, { keyFrame }); }
      finally { frame.close(); }
      if (keyFrame) lastKey = now;
    } catch { fail(); }
  };
  try {
    encoder.configure({ codec: "vp8", width: canvas.width, height: canvas.height, framerate: fps,
      bitrate: 2_500_000, latencyMode: "realtime" });
    timer = setInterval(tick, 1000 / fps);
  } catch (error) { close(); throw error; }
  return {
    close,
    save() {
      const now = performance.now();
      trim(now);
      if (closed || chunks.length < 2 || now - chunks.at(-1)!.timestamp / 1000 > 1000) throw Error();
      const start = chunks[0].timestamp / 1000;
      const durationMs = Math.round(now - start);
      return { data: replayWebM(chunks, canvas.width, canvas.height, durationMs, bytes), start, durationMs };
    }
  };
}
