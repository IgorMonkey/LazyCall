import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { MAX_TASK_FRAMES, frameCropPixels, type FrameCrop, type MeetingFrame, type TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { Button, Checkbox, Icon, IconButton } from "./ui";
import { FrameMarkup } from "./FrameMarkup";
import { stillFromClip, stillFromImage, type Still } from "./frame-markup";
import "./frame-viewer.css";

type FrameProps = { sessionId: string; frame: MeetingFrame };
type ViewerProps = {
  sessionId: string;
  frames: MeetingFrame[];
  lines: TranscriptLine[];
  initialId?: string;
  quickMarkup?: boolean;
  time: (ms: number) => string;
  selected: string[];
  crops: Record<string, FrameCrop>;
  onCrop: (id: string, crop: FrameCrop | undefined) => void;
  onSelect?: (ids: string[]) => void;
  onStill?: (frame: MeetingFrame, sourceId: string) => void;
  stillLimit: boolean;
  onStillLimit: () => void;
  onAnalyze?: () => void;
  analysis?: React.ReactNode;
  onClose: () => void;
};

async function loadImage(sessionId: string, id: string) {
  const image = new Image();
  image.src = await window.callme.readFrame(sessionId, id);
  await image.decode();
  return image;
}

export function useImage(sessionId: string, id?: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; src: HTMLImageElement | null }>();
  const key = JSON.stringify([sessionId, id, attempt]);
  useEffect(() => {
    if (!id) {
      setResult(undefined);
      return;
    }
    let active = true;
    void loadImage(sessionId, id).then(src => {
      if (active) setResult({ key, src });
    }, () => {
      if (active) setResult({ key, src: null });
    });
    return () => { active = false; };
  }, [sessionId, id, key]);
  // Never show the previous pixels alongside a new timestamp, even for one render.
  return { src: result?.key === key ? result.src : undefined, retry: () => setAttempt(value => value + 1) };
}

export function CropPreview({ image, crop, label }: { image: HTMLImageElement; crop: FrameCrop; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const node = canvas.current!;
    const { x, y, width, height } = frameCropPixels(crop, image.naturalWidth, image.naturalHeight);
    const scale = label ? 1 : Math.min(1, 200 / Math.max(width, height));
    node.width = Math.max(1, Math.round(width * scale));
    node.height = Math.max(1, Math.round(height * scale));
    node.getContext("2d")?.drawImage(image, x, y, width, height, 0, 0, node.width, node.height);
  }, [image, crop, label]);
  return <canvas className="frame-cropped" ref={canvas} role="img" aria-label={label} />;
}

export const FrameThumbnail = memo(function FrameThumbnail({ sessionId, frame, preview, crop }: FrameProps & { preview?: HTMLImageElement; crop?: FrameCrop }) {
  const { src: loaded } = useImage(sessionId, frame.clipMs ? undefined : frame.id);
  const src = preview ?? loaded;
  return <span aria-hidden="true" className="frame-thumbnail">
    {frame.clipMs ? <span className="frame-clip-thumb"><Icon name="play" />{clipTime(frame.clipMs)}</span> :
      src ? crop ? <CropPreview image={src} crop={crop} /> : <img alt="" src={src.src} /> : src === null && <Icon name="warning" />}
  </span>;
});

const clipTime = (ms: number) => "0:" + (Math.round(ms / 100) / 10).toFixed(1).padStart(4, "0");

function ClipPlayer({ sessionId, frame, onReady, onStill, atLimit }: FrameProps & {
  onReady: (value: boolean) => void; onStill?: (video: HTMLVideoElement) => void; atLimit: boolean;
}) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [seeking, setSeeking] = useState(false);
  const duration = frame.clipMs!;
  useLayoutEffect(() => {
    const node = video.current!;
    let active = true;
    let url: string | undefined;
    setState("loading");
    setPosition(0);
    setSeeking(false);
    void window.callme.readClip(sessionId, frame.id).then(bytes => {
      if (!active) return;
      url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "video/webm" }));
      node.src = url;
    }).catch(() => { if (active) setState("error"); });
    return () => {
      active = false;
      node.pause();
      node.removeAttribute("src");
      node.load();
      if (url) URL.revokeObjectURL(url);
    };
  }, [sessionId, frame.id, attempt]);
  const fail = () => { setState("error"); setPlaying(false); onReady(false); };
  const toggle = () => {
    const node = video.current!;
    if (node.paused) void node.play().catch(error => { if (error.name !== "AbortError" && node.isConnected) fail(); });
    else node.pause();
  };
  const action = playing ? t("Приостановить клип") : t("Воспроизвести клип");
  return <div className="frame-clip" aria-busy={state === "loading"}>
    <video ref={video} muted playsInline disablePictureInPicture preload="auto" aria-label={t("Клип без звука")}
      onClick={state === "ready" ? toggle : undefined}
      onLoadedData={() => { setState("ready"); onReady(true); }} onError={fail}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onSeeking={() => setSeeking(true)} onSeeked={() => setSeeking(false)}
      onTimeUpdate={event => setPosition(event.currentTarget.currentTime * 1000)} onEnded={() => setPosition(duration)} />
    {state === "ready" ? <div className="clip-controls">
      <IconButton icon={playing ? "pause" : "play"} aria-label={action} title={action} onClick={toggle} />
      <time>{clipTime(position)}</time>
      <input type="range" min={0} max={duration} step={100} value={Math.min(duration, position)}
        aria-label={t("Позиция в клипе")} aria-valuetext={clipTime(position)}
        style={{ "--played": Math.min(100, position / duration * 100) + "%" } as React.CSSProperties}
        onChange={event => {
          setPosition(event.currentTarget.valueAsNumber);
          video.current!.currentTime = event.currentTarget.valueAsNumber / 1000;
        }}
        onKeyDown={event => event.stopPropagation()} />
      <time>{clipTime(duration)}</time>
      {onStill && <Button size="compact" variant="quiet" icon="frames" className="still-button" disabled={atLimit || seeking}
        onClick={() => onStill(video.current!)}>{t("Стоп-кадр")}</Button>}
    </div> : state === "loading" ? <span role="status">{t("Загрузка…")}</span> :
      <div role="alert"><p>{t("Не удалось открыть клип.")}</p>
        <Button size="compact" icon="refresh" onClick={() => setAttempt(value => value + 1)}>{t("Повторить")}</Button>
      </div>}
  </div>;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
type Point = { x: number; y: number };

function CropEditor({ image, crop, onChange, onPending }: {
  image: HTMLImageElement; crop: FrameCrop; onChange: (value: FrameCrop) => void; onPending: (waiting: boolean) => void;
}) {
  const { t } = useI18n();
  const surface = useRef<HTMLDivElement>(null);
  const active = useRef<{ id: number; start: Point } | null>(null);
  const [corner, setCorner] = useState<Point>();
  const { naturalWidth: width, naturalHeight: height } = image;
  const pixels = frameCropPixels(crop, width, height);
  const minW = Math.min(1, 8 / width), minH = Math.min(1, 8 / height);
  useLayoutEffect(() => { surface.current?.focus(); }, []);
  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: clamp((event.clientX - box.left) / box.width, 0, 1), y: clamp((event.clientY - box.top) / box.height, 0, 1) };
  }
  function update(event: PointerEvent<HTMLDivElement>) {
    const drag = active.current;
    if (!drag || drag.id !== event.pointerId) return false;
    const end = point(event);
    const w = Math.abs(end.x - drag.start.x), h = Math.abs(end.y - drag.start.y);
    if (w < minW || h < minH) return false;
    onChange({ x: Math.min(drag.start.x, end.x), y: Math.min(drag.start.y, end.y), width: w, height: h });
    return true;
  }
  function reset() { active.current = null; setCorner(undefined); onPending(false); }
  return <div ref={surface} className="frame-crop-canvas" role="application" tabIndex={0}
    aria-label={t("Область для задачи")} aria-describedby="crop-help crop-size"
    style={{ width: "min(100cqw, " + (100 * width / height) + "cqh)", aspectRatio: width / height }}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const start = point(event);
      const box = event.currentTarget.getBoundingClientRect();
      const edgeX = Math.abs(start.x - crop.x) * box.width < 9 ? crop.x + crop.width :
        Math.abs(start.x - crop.x - crop.width) * box.width < 9 ? crop.x : undefined;
      const edgeY = Math.abs(start.y - crop.y) * box.height < 9 ? crop.y + crop.height :
        Math.abs(start.y - crop.y - crop.height) * box.height < 9 ? crop.y : undefined;
      // Dragging a visible handle keeps the opposite corner fixed.
      const opposite = edgeX !== undefined && edgeY !== undefined ? { x: edgeX, y: edgeY } : start;
      active.current = { id: event.pointerId, start: corner ?? opposite };
      onPending(true);
    }}
    onPointerMove={event => { if (active.current) update(event); }}
    onPointerCancel={reset}
    onPointerUp={event => {
      const drag = active.current;
      if (drag?.id !== event.pointerId) return;
      if (update(event)) reset();
      else { setCorner(drag.start); active.current = null; }
    }}
    onKeyDown={event => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      reset();
      const step = event.altKey ? 1 : 8;
      const dx = (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0) / width;
      const dy = (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0) / height;
      onChange(event.shiftKey ?
        { ...crop, width: clamp(crop.width + dx, minW, 1 - crop.x), height: clamp(crop.height + dy, minH, 1 - crop.y) } :
        { ...crop, x: clamp(crop.x + dx, 0, 1 - crop.width), y: clamp(crop.y + dy, 0, 1 - crop.height) });
    }}>
    <img alt="" draggable={false} src={image.src} />
    <div className="frame-crop-outline" style={{ left: crop.x * 100 + "%", top: crop.y * 100 + "%", width: crop.width * 100 + "%", height: crop.height * 100 + "%" }}>
      <i /><i /><i /><i />
    </div>
    {corner && <span className="frame-crop-anchor" style={{ left: corner.x * 100 + "%", top: corner.y * 100 + "%" }} />}
    <span id="crop-size" aria-live="polite">{pixels.width} × {pixels.height} px</span>
  </div>;
}

function nearbySpeech(lines: TranscriptLine[], atMs: number) {
  let best: TranscriptLine | undefined;
  let distance = 5000;
  for (const line of lines) {
    const gap = Math.max(0, line.startMs - atMs, atMs - line.endMs);
    if (gap <= distance && (!best || gap < distance || line.startMs > best.startMs)) {
      best = line;
      distance = gap;
    }
  }
  return best;
}

export function FrameViewer({ sessionId, frames, lines, initialId, quickMarkup, time, selected, crops, onCrop, onSelect, onStill, stillLimit, onStillLimit, onAnalyze, analysis, onClose }: ViewerProps) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(new Set<string>());
  const [current, setCurrent] = useState(initialId ?? frames[0]?.id);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<string>();
  // A direct edit must never fall back to another screenshot if its source is gone.
  const direct = quickMarkup && onStill && !frames.find(item => item.id === initialId)?.clipMs;
  const position = frames.findIndex(frame => frame.id === (direct ? initialId : current));
  const index = direct ? position : Math.max(0, position);
  const frame = frames[index];
  const { src, retry } = useImage(sessionId, frame?.clipMs ? undefined : frame?.id);
  const [readyClip, setReadyClip] = useState<string>();
  const [draft, setDraft] = useState<FrameCrop>();
  const [viewerStill, setStill] = useState<Still>();
  const [saving, setSaving] = useState(false);
  const [stillFailed, setStillFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const crop = frame && crops[frame.id];
  const hasClips = frames.some(item => item.clipMs);
  const quote = useMemo(() => frame && nearbySpeech(lines, frame.atMs), [lines, frame]);
  const series = frame?.burst ? frames.filter(item => item.burst === frame.burst) : [];
  const allAttached = series.every(item => selected.includes(item.id));
  const seriesFull = selected.length + series.filter(item => !selected.includes(item.id)).length > MAX_TASK_FRAMES;
  const attached = frame && selected.includes(frame.id);
  const atLimit = !attached && selected.length >= MAX_TASK_FRAMES;
  const copyBlocked = stillLimit || atLimit;
  const directStill = useMemo(() => {
    if (!direct || !src || atLimit) return;
    try { return stillFromImage(src, frame, crop); }
    catch { return null; }
  }, [direct, src, frame, crop, atLimit]);
  const still = direct ? directStill : viewerStill;
  const editing = direct || !!still;
  const usable = frame?.clipMs ? readyClip === frame.id : !!src;
  const canAnalyze = onAnalyze && selected.length > 0 && selected.every(id => frames.some(item => item.id === id && !item.clipMs));

  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  useLayoutEffect(() => {
    strip.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);
  useEffect(() => {
    const root = strip.current;
    if (!root) return;
    // Keep only visible thumbnails and one adjacent shot on each side in memory.
    const observer = new IntersectionObserver(entries => {
      setVisible(previous => {
        const next = new Set(previous);
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.frame!;
          if (entry.isIntersecting) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    }, { root, rootMargin: "0px 104px" });
    for (const button of root.children) observer.observe(button);
    return () => observer.disconnect();
  }, [frames]);

  function navigate(next: number) {
    if (!frames[next] || checking || draft || still || index === next) return;
    setReadyClip(undefined);
    setCurrent(frames[next].id);
    setFailed(undefined);
    setStillFailed(false);
    if (strip.current?.contains(document.activeElement)) {
      (strip.current.children[next] as HTMLButtonElement).focus({ preventScroll: true });
    }
  }
  function select(items: MeetingFrame[], include: boolean) {
    const ids = new Set(selected);
    for (const item of items) {
      if (include) ids.add(item.id);
      else ids.delete(item.id);
    }
    if (ids.size <= MAX_TASK_FRAMES) onSelect?.(frames.filter(item => ids.has(item.id)).map(item => item.id));
  }
  async function toggleSeries() {
    if (allAttached) return select(series, false);
    setChecking(true);
    setFailed(undefined);
    try {
      // Check the whole series before adding anything, including off-screen images.
      for (const item of series) {
        if (!dialog.current?.open) return;
        await loadImage(sessionId, item.id);
      }
      if (dialog.current?.open) select(series, true);
    } catch { setFailed(frame.id); }
    finally { setChecking(false); }
  }

  function finishEdit(apply: boolean) {
    if (apply && draft && !pending && !atLimit) {
      onCrop(frame.id, draft);
      select([frame], true);
    }
    setDraft(undefined);
    setPending(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }
  function startMarkup(video?: HTMLVideoElement) {
    try {
      setStillFailed(false);
      setStill(video ? stillFromClip(video, frame) : stillFromImage(src!, frame, crop));
    } catch { setStillFailed(true); }
  }
  function finishMarkup() {
    if (direct) return dialog.current?.close();
    setStill(undefined);
    requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(".still-button:enabled")?.focus());
  }
  async function saveCopy(getJpeg: () => string) {
    if (!onStill || !still || saving || copyBlocked) return;
    setSaving(true);
    try {
      const copy = await window.callme.saveStill(sessionId, still.atMs, getJpeg());
      if (!dialog.current?.open) return;
      if (copy === null) { onStillLimit(); return; }
      onStill(copy, frame.id);
      if (direct) return dialog.current.close();
      setCurrent(copy.id);
      setReadyClip(undefined);
      setStill(undefined);
      requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(".frame-strip [aria-current]")?.focus());
    } finally { setSaving(false); }
  }
  return <dialog ref={dialog} className="frame-viewer" aria-labelledby={analysis ? "analysis-title" : "frame-title"} onClose={onClose}
    onCancel={event => {
      if (analysis) { event.preventDefault(); dialog.current?.querySelector<HTMLButtonElement>(".analysis-back")?.click(); return; }
      if (draft) { event.preventDefault(); finishEdit(false); }
      if (still) { event.preventDefault(); if (!saving) finishMarkup(); }
    }}
    onKeyDown={event => {
      if (analysis || draft || editing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(index + (event.key === "ArrowLeft" ? -1 : 1));
      }
    }}>
    {analysis}
    <div className="settings-heading" hidden={!!analysis}>
      <h2 id="frame-title">{editing ? t("Разметка кадра") : hasClips ? t("Кадры и клипы") : t("Кадры встречи")}</h2>
      {frame && <span role="status"><time>{time(still?.atMs ?? frame.atMs)}</time>
        {!editing && t("{index} из {total}", { index: index + 1, total: frames.length })}
        {!editing && frame.still && t("Копия")}</span>}
      <IconButton icon="close" disabled={saving} aria-label={editing ? t("Закрыть разметку") : t("Закрыть просмотр кадров")}
        onClick={() => still ? finishMarkup() : dialog.current?.close()} />
    </div>
    {!frame ? <p className="frame-empty" role="alert">{direct ? t("Кадр недоступен. Возможно, файл переместили или удалили.") : t("Кадров пока нет.")}</p> :
      editing && <FrameMarkup key={frame.id} still={still} fromClip={!!frame.clipMs} saving={saving} onSave={saveCopy} onCancel={finishMarkup}
        limitMessage={stillLimit ? attached ? t("Лимит снимков достигнут. Исходник остался в задаче. Снимите его выбор перед отправкой.") :
          t("Лимит снимков достигнут. Копия не добавлена.") : undefined}
        unavailable={atLimit ? t("Лимит вложений достигнут. Снимите выбор с другого файла.") :
          src === null ? t("Кадр недоступен. Возможно, файл переместили или удалили.") :
          still === null ? t("Не удалось получить кадр. Повторите попытку.") : undefined}
        onRetry={atLimit ? undefined : retry} />}
    {frame && !direct && <>
      <div className="frame-viewer-body" hidden={!!still || !!analysis}>
        <div className="frame-stage" aria-busy={!frame.clipMs && src === undefined}>
          {frame.clipMs ? <ClipPlayer key={frame.id} sessionId={sessionId} frame={frame} onStill={onStill && startMarkup}
            atLimit={copyBlocked} onReady={ready => setReadyClip(ready ? frame.id : undefined)} /> :
            src && draft ? <CropEditor image={src} crop={draft} onChange={setDraft} onPending={setPending} /> :
            src && crop ? <CropPreview image={src} crop={crop} label={t("Область для задачи")} /> :
            src ? <img src={src.src} alt={t("Кадр в {time}", { time: time(frame.atMs) })} /> :
            src === null ? <div role="alert">
              <p>{t("Кадр недоступен. Возможно, файл переместили или удалили.")}</p>
              <Button icon="refresh" size="compact" onClick={() => {
                (strip.current?.children[index] as HTMLButtonElement | undefined)?.focus({ preventScroll: true });
                retry();
              }}>{t("Повторить")}</Button>
            </div> : <span role="status">{t("Загрузка…")}</span>}
        </div>
        {draft ? <div className="frame-caption"><p id="crop-help">{pending ?
          t("Выберите противоположный угол.") :
          t("Обведите область или нажмите на два угла. Стрелки перемещают область, Shift со стрелками меняет размер.")}</p></div> :
        <div className="frame-caption">
          {quote ? <p key={quote.id}><strong>{quote.source === "self" ? t("Вы") : t("Собеседники")} <time>{time(quote.startMs)}</time></strong> {quote.text}</p>
            : <span>{t("В это время нет реплик.")}</span>}
        </div>}
        {frames.length > 1 && <div className="frame-navigation" inert={!!draft}>
          <IconButton icon="chevron" aria-label={t("Предыдущий кадр")} disabled={checking || !index} onClick={() => navigate(index - 1)} />
          <div className="frame-strip" ref={strip}>
            {frames.map((shot, i) => {
              const chosen = selected.includes(shot.id);
              const label = shot.clipMs ? t("Клип в {time}", { time: time(shot.atMs) }) :
                chosen ? t("Кадр в {time} выбран для задачи", { time: time(shot.atMs) }) : t("Кадр в {time}", { time: time(shot.atMs) });
              return <Button key={shot.id} variant="quiet" data-frame={shot.id} aria-current={index === i || undefined}
                aria-label={shot.still ? t("Копия") + " — " + label : label}
                tabIndex={i === index ? 0 : -1} disabled={checking} onClick={() => navigate(i)}>
                {visible.has(shot.id) && <FrameThumbnail sessionId={sessionId} frame={shot} preview={i === index && src || undefined} crop={crops[shot.id]} />}
                <time>{time(shot.atMs)}{shot.still && " " + t("Копия")}</time>
                {chosen && <span className="frame-checked"><Icon name="check" /></span>}
              </Button>;
            })}
          </div>
          <IconButton icon="chevron" aria-label={t("Следующий кадр")} disabled={checking || index === frames.length - 1} onClick={() => navigate(index + 1)} />
        </div>}
      </div>
      {draft ? <div className="settings-actions">
        <span role="status">{t("В задачу попадёт только область. Исходный кадр останется во встрече.")}</span>
        <Button variant="quiet" onClick={() => finishEdit(false)}>{t("cancel")}</Button>
        <Button variant="primary" disabled={pending || atLimit} onClick={() => finishEdit(true)}>{t("Добавить область")}</Button>
      </div> : <div className="settings-actions" hidden={!!still || !!analysis} aria-busy={checking}>
        {onSelect && <>
          <Checkbox checked={attached} disabled={checking || (!attached && (!usable || atLimit))}
            onChange={() => select([frame], !attached)}>{t("В задачу")}</Checkbox>
          <div className="frame-tools">
          {!frame.clipMs && <Button ref={editButton} size="compact" variant="quiet" disabled={!src || checking || atLimit}
            onClick={() => setDraft(crop ?? { x: .15, y: .15, width: .7, height: .7 })}>
            {crop ? t("Изменить область") : t("Выделить область")}
          </Button>}
          {onStill && !frame.clipMs && <Button size="compact" variant="quiet" className="still-button"
            disabled={!src || checking || copyBlocked} onClick={() => startMarkup()}>{t("Разметить")}</Button>}
          {crop && <Button size="compact" variant="quiet" disabled={checking} title={t("Сбросить область и снять выбор кадра")}
            onClick={() => { onCrop(frame.id, undefined); select([frame], false); editButton.current?.focus(); }}>{t("Сбросить область")}</Button>}
          {series.length > 1 && <Button variant="quiet" size="compact" aria-disabled={checking}
            disabled={!allAttached && (seriesFull || !src)} onClick={() => { if (!checking) void toggleSeries(); }}>
            {checking && <span className="spinner" aria-hidden="true" />}
            {allAttached ? t("Убрать серию ({count})", { count: series.length }) : t("Добавить серию ({count})", { count: series.length })}
          </Button>}
          </div>
          <span className="frame-choice-status" role="status">{stillFailed ? t("Не удалось получить кадр. Повторите попытку.") :
            failed === frame.id ? t("Часть кадров недоступна. Выберите доступные по одному.") :
            stillLimit ? t("Лимит снимков достигнут. Разметка и стоп-кадры недоступны.") :
            seriesFull && series.length > 1 ? t("Вся серия не поместится. Выберите отдельные кадры.") :
              atLimit ? t("Лимит вложений достигнут. Снимите выбор с другого файла.") :
              frame.clipMs ? t("Без звука. Клип можно сохранить с задачей локально.") :
              hasClips ? t("Выбрано файлов: {count} из {limit}", { count: selected.length, limit: MAX_TASK_FRAMES }) :
                t("Выбрано кадров: {count} из {limit}", { count: selected.length, limit: MAX_TASK_FRAMES })}</span>
        </>}
        <div className="frame-finish">
        {canAnalyze && <Button className="analyze-selected" disabled={checking} size="compact" variant="quiet" icon="assistant"
          title={t("Выбранные снимки будут отправлены только после подтверждения.")}
          onClick={() => { dialog.current?.querySelector("video")?.pause(); onAnalyze(); }}>{t("Анализ в Codex")}</Button>}
        <Button variant="primary" disabled={checking} onClick={() => dialog.current?.close()}>{selected.length ? t("Оставить в задаче ({count})", { count: selected.length }) : t("close")}</Button>
        </div>
      </div>}
    </>}
  </dialog>;
}
