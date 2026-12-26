import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAX_TASK_FRAMES, type MeetingFrame, type TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { Button, Checkbox, Icon, IconButton } from "./ui";
import "./frame-viewer.css";

type FrameProps = { sessionId: string; frame: MeetingFrame };
type ViewerProps = {
  sessionId: string;
  frames: MeetingFrame[];
  lines: TranscriptLine[];
  initialId?: string;
  time: (ms: number) => string;
  selected: string[];
  onSelect?: (ids: string[]) => void;
  onClose: () => void;
};

async function loadImage(sessionId: string, id: string) {
  const image = new Image();
  image.src = await window.callme.readFrame(sessionId, id);
  await image.decode();
  return image.src;
}

function useImage(sessionId: string, id?: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; src: string | null }>();
  const key = JSON.stringify([sessionId, id, attempt]);
  useEffect(() => {
    if (!id) return;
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

export const FrameThumbnail = memo(function FrameThumbnail({ sessionId, frame, preview }: FrameProps & { preview?: string }) {
  const { src: loaded } = useImage(sessionId, frame.id);
  const src = preview ?? loaded;
  return <span aria-hidden="true" className="frame-thumbnail">
    {src ? <img alt="" src={src} /> : src === null && <Icon name="warning" />}
  </span>;
});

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

export function FrameViewer({ sessionId, frames, lines, initialId, time, selected, onSelect, onClose }: ViewerProps) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(new Set<string>());
  const [current, setCurrent] = useState(initialId ?? frames[0]?.id);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<string>();
  const index = Math.max(0, frames.findIndex(frame => frame.id === current));
  const frame = frames[index];
  const { src, retry } = useImage(sessionId, frame?.id);
  const quote = useMemo(() => frame && nearbySpeech(lines, frame.atMs), [lines, frame]);
  const series = frame?.burst ? frames.filter(item => item.burst === frame.burst) : [];
  const allAttached = series.every(item => selected.includes(item.id));
  const seriesFull = selected.length + series.filter(item => !selected.includes(item.id)).length > MAX_TASK_FRAMES;
  const attached = frame && selected.includes(frame.id);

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
    if (!frames[next] || checking) return;
    setCurrent(frames[next].id);
    setFailed(undefined);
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

  return <dialog ref={dialog} className="frame-viewer" aria-labelledby="frame-title" onClose={onClose}
    onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(index + (event.key === "ArrowLeft" ? -1 : 1));
      }
    }}>
    <div className="settings-heading">
      <h2 id="frame-title">{t("Кадры встречи")}</h2>
      {frame && <span role="status"><time>{time(frame.atMs)}</time>{t("{index} из {total}", { index: index + 1, total: frames.length })}</span>}
      <IconButton icon="close" aria-label={t("Закрыть просмотр кадров")} onClick={() => dialog.current?.close()} />
    </div>
    {!frame ? <p className="frame-empty">{t("Кадров пока нет.")}</p> : <>
      <div className="frame-viewer-body">
        <div className="frame-stage" aria-busy={src === undefined}>
          {src ? <img src={src} alt={t("Кадр в {time}", { time: time(frame.atMs) })} /> :
            src === null ? <div role="alert">
              <p>{t("Кадр недоступен. Возможно, файл переместили или удалили.")}</p>
              <Button icon="refresh" size="compact" onClick={retry}>{t("Повторить")}</Button>
            </div> : <span role="status">{t("Загрузка…")}</span>}
        </div>
        <div className="frame-caption">
          {quote ? <p key={quote.id}><strong>{quote.source === "self" ? t("Вы") : t("Собеседники")} <time>{time(quote.startMs)}</time></strong> {quote.text}</p>
            : <span>{t("В это время нет реплик.")}</span>}
        </div>
        {frames.length > 1 && <div className="frame-navigation">
          <IconButton icon="chevron" aria-label={t("Предыдущий кадр")} disabled={checking || !index} onClick={() => navigate(index - 1)} />
          <div className="frame-strip" ref={strip}>
            {frames.map((shot, i) => {
              const chosen = selected.includes(shot.id);
              return <Button key={shot.id} variant="quiet" data-frame={shot.id} aria-current={index === i || undefined}
                aria-label={chosen ? t("Кадр в {time} выбран для задачи", { time: time(shot.atMs) }) : t("Кадр в {time}", { time: time(shot.atMs) })}
                tabIndex={i === index ? 0 : -1} disabled={checking} onClick={() => navigate(i)}>
                {visible.has(shot.id) && <FrameThumbnail sessionId={sessionId} frame={shot} preview={i === index && src || undefined} />}
                <time>{time(shot.atMs)}</time>
                {chosen && <span className="frame-checked"><Icon name="check" /></span>}
              </Button>;
            })}
          </div>
          <IconButton icon="chevron" aria-label={t("Следующий кадр")} disabled={checking || index === frames.length - 1} onClick={() => navigate(index + 1)} />
        </div>}
      </div>
      <div className="settings-actions" aria-busy={checking}>
        {onSelect && <>
          <Checkbox checked={attached} disabled={checking || (!attached && (!src || selected.length >= MAX_TASK_FRAMES))}
            onChange={() => select([frame], !attached)}>{t("В задачу")}</Checkbox>
          {series.length > 1 && <Button variant="quiet" size="compact" aria-disabled={checking}
            disabled={!allAttached && (seriesFull || !src)} onClick={() => { if (!checking) void toggleSeries(); }}>
            {checking && <span className="spinner" aria-hidden="true" />}
            {allAttached ? t("Убрать серию ({count})", { count: series.length }) : t("Добавить серию ({count})", { count: series.length })}
          </Button>}
          <span role="status">{failed === frame.id ? t("Часть кадров недоступна. Выберите доступные по одному.") :
            seriesFull && series.length > 1 ? t("Вся серия не поместится. Выберите отдельные кадры.") :
              t("Выбрано кадров: {count} из {limit}", { count: selected.length, limit: MAX_TASK_FRAMES })}</span>
        </>}
        <Button variant="primary" disabled={checking} onClick={() => dialog.current?.close()}>{t("Готово")}</Button>
      </div>
    </>}
  </dialog>;
}
