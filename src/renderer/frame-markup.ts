import { frameCropPixels, type FrameCrop, type MeetingFrame } from "../shared";
import { inkArrow } from "./ink-arrow";

export type Still = { source: HTMLCanvasElement; atMs: number };
export type Point = { x: number; y: number };
export type Tool = "arrow" | "highlight" | "blur" | "redact";
export type Mark = { tool: Tool; start: Point; end: Point };

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error();
  return ctx;
}

export function stillFromImage(image: HTMLImageElement, frame: MeetingFrame, crop?: FrameCrop): Still {
  const w = image.naturalWidth, h = image.naturalHeight;
  const { x, y, width, height } = crop ? frameCropPixels(crop, w, h) : { x: 0, y: 0, width: w, height: h };
  const ctx = surface(width, height);
  ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
  return { source: ctx.canvas, atMs: frame.atMs };
}

export function stillFromClip(video: HTMLVideoElement, frame: MeetingFrame): Still {
  video.pause();
  if (video.seeking || video.readyState < video.HAVE_CURRENT_DATA) throw Error();
  // Capture the pixels and their presentation timestamp together. The slider
  // and React's last timeupdate may both be behind the displayed frame.
  const picture = new VideoFrame(video);
  try {
    const ctx = surface(picture.displayWidth, picture.displayHeight);
    ctx.drawImage(picture, 0, 0);
    const offset = Math.min(frame.clipMs!, Math.max(0, Math.round(picture.timestamp / 1000)));
    return { source: ctx.canvas, atMs: frame.atMs + offset };
  } finally { picture.close(); }
}

function rectangle({ start, end }: Mark): [number, number, number, number] {
  return [Math.min(start.x, end.x), Math.min(start.y, end.y), Math.abs(start.x - end.x), Math.abs(start.y - end.y)];
}

function paint(ctx: CanvasRenderingContext2D, mark: Mark) {
  const { start, end, tool } = mark;
  const box = rectangle(mark);
  if (tool === "redact") {
    ctx.fillStyle = "#131820";
    ctx.fillRect(...box);
    return;
  }
  const weight = Math.max(2, Math.max(ctx.canvas.width, ctx.canvas.height) / 320);
  if (tool === "blur") {
    ctx.save();
    ctx.beginPath();
    ctx.rect(...box);
    ctx.clip();
    ctx.filter = "blur(" + Math.max(8, weight * 3) + "px)";
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
    return;
  }
  if (tool === "arrow") return inkArrow(ctx, start, end, weight);
  ctx.beginPath();
  ctx.fillStyle = "#ffb14d2b";
  ctx.fillRect(...box);
  ctx.rect(...box);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = "#24161da6";
  ctx.lineWidth = weight * 1.65;
  ctx.stroke();
  ctx.strokeStyle = "#ffbd55";
  ctx.lineWidth = weight;
  ctx.stroke();
}

// Keep opaque masks effective even when an overlapping blur was added earlier.
// Undo stores coordinates, never a stack of full-resolution pixel buffers.
export function drawMarks(canvas: HTMLCanvasElement, source: HTMLCanvasElement, marks: Mark[]) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error();
  ctx.drawImage(source, 0, 0);
  for (const mark of marks) if (mark.tool === "redact") paint(ctx, mark);
  for (const mark of marks) if (mark.tool !== "redact") paint(ctx, mark);
  for (const mark of marks) if (mark.tool === "redact") paint(ctx, mark);
}

export function stillJpeg(canvas: HTMLCanvasElement) {
  const prefix = "data:image/jpeg;base64,";
  for (const quality of [.91, .75, .55]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.startsWith(prefix) && url.length - prefix.length <= 2_000_000) return url;
  }
  throw Error();
}
