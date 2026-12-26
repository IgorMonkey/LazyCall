import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { drawMarks, stillJpeg, type Mark, type Point, type Still, type Tool } from "./frame-markup";
import { useI18n } from "./i18n";
import { Button } from "./ui";

type Props = {
  still?: Still | null;
  unavailable?: string;
  limitMessage?: string;
  onRetry?: () => void;
  fromClip: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: (getJpeg: () => string) => Promise<void>;
};

const tools: Tool[] = ["arrow", "highlight", "blur", "redact"];
const cap = (v: number, max: number) => Math.round(Math.max(0, Math.min(v, max)));

export function FrameMarkup({ still, unavailable, limitMessage, onRetry, fromClip, saving, onCancel, onSave }: Props) {
  const { t } = useI18n();
  const labels = { arrow: t("Стрелка"), highlight: t("Рамка"), blur: t("Размыть"), redact: t("Закрыть данные") };
  const { width, height } = still?.source ?? { width: 0, height: 0 };
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const [tool, setTool] = useState<Tool>("arrow");
  const [marks, setMarks] = useState<Mark[]>([]);
  const [anchor, setAnchor] = useState<Point>();
  const [cursor, setCursor] = useState<Point>();
  const [failed, setFailed] = useState(false);
  const [renderError, setRenderError] = useState(false);

  useLayoutEffect(() => { canvas.current?.focus(); }, [still]);
  useLayoutEffect(() => {
    if (!still) return;
    const preview = anchor && cursor ? [...marks, { start: anchor, end: cursor, tool }] : marks;
    try {
      drawMarks(canvas.current!, still.source, preview);
      setRenderError(false);
    } catch { setRenderError(true); }
  }, [still, marks, tool, anchor, cursor]);

  function reset() {
    pointer.current = null;
    setAnchor(undefined);
    setCursor(undefined);
    setFailed(false);
  }
  function undo() {
    if (!anchor) setMarks(previous => previous.slice(0, -1));
    reset();
  }
  function point(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: cap((event.clientX - rect.left) / rect.width * width, width),
      y: cap((event.clientY - rect.top) / rect.height * height, height) };
  }
  function place(end: Point) {
    pointer.current = null;
    if (!anchor) return setAnchor(end);
    const dx = Math.abs(anchor.x - end.x), dy = Math.abs(anchor.y - end.y);
    if (tool === "arrow" ? Math.hypot(dx, dy) < 3 : !dx || !dy) return;
    setMarks(previous => [...previous, { start: anchor, end, tool }]);
    reset();
  }
  const help = anchor ? t("Укажите конец отметки. Для отмены нажмите Esc.") :
    tool === "blur" ? t("Размытие не защищает данные. Для личной информации выберите «Закрыть данные».") :
    t("Проведите мышью или укажите две точки. С клавиатуры используйте стрелки и Enter.");
  return <div className="frame-markup" onKeyDown={event => {
    if (saving || limitMessage || !still) return;
    if (event.key === "Escape" && anchor) { event.preventDefault(); reset(); }
    if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ" && !event.shiftKey) { event.preventDefault(); undo(); }
  }}>
    <div className="frame-viewer-body" inert={saving || !!limitMessage}>
      <div className="frame-tools" role="group" aria-label={t("Разметка кадра")}>
        {tools.map(value => <Button key={value} size="compact" variant="quiet" disabled={!still} aria-pressed={tool === value}
          onClick={() => { reset(); setTool(value); canvas.current?.focus(); }}>{labels[value]}</Button>)}
        <Button size="compact" variant="quiet" disabled={!anchor && !marks.length} title="Ctrl+Z"
          onClick={undo}>{t("Отменить правку")}</Button>
      </div>
      <div className="frame-stage" aria-busy={!still && !unavailable}>
        {!still ? unavailable ? <div role="alert">
          <p>{unavailable}</p>
          {onRetry && <Button icon="refresh" size="compact" onClick={onRetry}>{t("Повторить")}</Button>}
        </div> : <span role="status">{t("Загрузка…")}</span> :
        <div className="frame-markup-surface" style={{ width: "min(100cqw, " + (100 * width / height) + "cqh)", aspectRatio: width / height }}>
          <canvas width={width} height={height} ref={canvas} tabIndex={0} role="application"
            aria-label={labels[tool]} aria-describedby="mark-help"
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              pointer.current = event.pointerId;
              setCursor(undefined);
              setAnchor(anchor ?? point(event));
            }}
            onPointerMove={event => { if (pointer.current === event.pointerId) setCursor(point(event)); }}
            onPointerUp={event => { if (pointer.current === event.pointerId) place(point(event)); }}
            onPointerCancel={reset}
            onKeyDown={event => {
              const p = cursor ?? anchor ?? { x: Math.round(width / 2), y: Math.round(height / 2) };
              if (event.key === "Enter" || event.key === " ") { event.preventDefault(); place(p); return; }
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault();
              const step = event.shiftKey ? 40 : event.altKey ? 1 : 8;
              setCursor({ x: cap(p.x + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0), width),
                y: cap(p.y + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0), height) });
            }} />
          {[anchor, cursor].map((p, index) => p && <span key={index} className="frame-crop-anchor"
            style={{ left: p.x / width * 100 + "%", top: p.y / height * 100 + "%" }} />)}
        </div>}
      </div>
      <div className="frame-caption"><p id="mark-help">{still && help}</p></div>
    </div>
    <div className="settings-actions" aria-busy={saving}>
      {limitMessage ? <span role="alert">{limitMessage}</span> :
        failed || renderError ? <span role="alert">{t("Не удалось создать копию. Повторите попытку или выберите меньшую область.")}</span> :
        <span role="status">{t("Копия заменит исходник в задаче. Оригинал останется во встрече.")}</span>}
      <Button variant="quiet" disabled={saving} onClick={onCancel}>{t("cancel")}</Button>
      <Button variant="primary" loading={saving} disabled={!!limitMessage || !still || !!anchor || renderError || (!marks.length && !fromClip)}
        onClick={() => {
          setFailed(false);
          void onSave(() => stillJpeg(canvas.current!)).catch(() => setFailed(true));
        }}>{t("Добавить копию")}</Button>
    </div>
  </div>;
}
