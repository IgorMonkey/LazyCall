import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { AssistantMessage, FrameCrop, MeetingFrame } from "../shared";
import { useImage, CropPreview } from "./FrameViewer";
import { useI18n } from "./i18n";
import { Reply } from "./Reply";
import { Button, IconButton } from "./ui";

type Props = {
  sessionId: string; frames: MeetingFrame[]; crops: Record<string, FrameCrop>;
  messages: AssistantMessage[]; time: (ms: number) => string;
  onClose: () => void; onAddNote: (text: string) => boolean;
};

function Preview({ sessionId, frame, crop, label, onReady }: {
  sessionId: string; frame: MeetingFrame; crop?: FrameCrop; label: string; onReady: (id: string) => void;
}) {
  const { t } = useI18n();
  const { src, retry } = useImage(sessionId, frame.id);
  useLayoutEffect(() => { if (src) onReady(frame.id); }, [src, frame.id, onReady]);
  return <div className="frame-thumbnail">
    {src ? crop ? <CropPreview image={src} crop={crop} label={label} /> : <img alt={label} src={src.src} /> :
      src === null ? <Button icon="refresh" onClick={retry}>{t("Повторить")}</Button> : <span role="status">{t("Загрузка…")}</span>}
  </div>;
}

export function FrameAnalysis({ sessionId, frames, crops, messages, time, onClose, onAddNote }: Props) {
  const { t } = useI18n();
  const back = useRef<HTMLButtonElement>(null);
  const [requestId, setRequestId] = useState("");
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(new Set<string>());
  const markReady = useCallback((id: string) => setReady(old => new Set(old).add(id)), []);
  const message = messages.find(item => item.id === requestId);
  const pending = !!requestId && (!message || message.state === "streaming");
  useLayoutEffect(() => { back.current?.focus(); }, []);
  function leave() {
    const viewer = back.current?.closest("dialog");
    onClose();
    requestAnimationFrame(() => viewer?.querySelector<HTMLButtonElement>(".analyze-selected")?.focus());
  }

  async function send() {
    setNotice(""); setStarting(true);
    try {
      const ids = frames.map(frame => frame.id);
      const areas = Object.fromEntries(ids.filter(id => crops[id]).map(id => [id, crops[id]]));
      const request = await window.callme.analyzeFrames(sessionId, ids, areas);
      setRequestId(request.requestId);
    } catch { setNotice("Не удалось отправить снимки. Проверьте файлы и подключение Codex."); }
    finally { setStarting(false); }
  }

  return <div className="frame-analysis">
    <div className="settings-heading">
      <h2 id="analysis-title">{t("Анализ в Codex")}</h2>
      <IconButton icon="close" aria-label={t("close")} disabled={starting} onClick={leave} />
    </div>
    <div className="analysis-body">
      <div className="analysis-previews" role="group" aria-label={t("Выбранные изображения")}>{frames.map(frame => <div key={frame.id}>
        <Preview sessionId={sessionId} frame={frame} crop={crops[frame.id]} label={t("Кадр в {time}", { time: time(frame.atMs) })} onReady={markReady} />
        <time>{time(frame.atMs)}</time>
      </div>)}</div>
      {!requestId && <p>{t("Codex получит только показанные снимки или выделенные области и время. Описание ошибки сохранится в переписке встречи.")}</p>}
      {message && <Reply pinned message={message} onError={setNotice}
        onAddNote={text => { setNotice(onAddNote(text) ? "Добавлено в заметки." : "В заметках недостаточно места для этого ответа."); }} />}
      {notice && <p role="status">{t(notice)}</p>}
    </div>
    <div className="settings-actions">
      {pending && <Button onClick={() => void window.callme.agentCancel(requestId).catch(() => setNotice("Не удалось остановить анализ."))}>{t("stop")}</Button>}
      <Button ref={back} className="analysis-back" variant="quiet" disabled={starting} onClick={leave}>{t("К кадрам")}</Button>
      {!pending && message?.state !== "done" && <Button variant="primary" disabled={!frames.length || frames.some(f => !ready.has(f.id))} loading={starting} onClick={() => void send()}>{t("Отправить в Codex")}</Button>}
    </div>
  </div>;
}
