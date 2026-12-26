import { useLayoutEffect, useRef, useState } from "react";
import type { AssistantMessage, TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { Reply } from "./Reply";
import { Button, Icon, IconButton } from "./ui";

function QuoteMark() {
  return <svg className="quote-mark" aria-hidden="true" viewBox="0 0 24 20" fill="currentColor">
    <path d="M10 2C5 3 1 8 1 13c0 3 2 5 5 4 4-1 4-7-1-7 1-3 3-5 6-7 .5-.6 0-1.3-1-1ZM21 1c-4 1-9 7-9 11 0 3 2 5 5 4 4-1 4-7-1-7 1-3 3-5 6-7 .5-.6 0-1.3-1-1Z" />
  </svg>;
}

export interface SideAnswer {
  reveal?: object;
  message?: AssistantMessage;
  question?: string;
  line?: TranscriptLine;
  onJump: (id: string) => void;
  onReturn: () => void;
}

export function PinnedReply({ reveal, message, question, line, time, onJump, onReturn, onAddNote, onError, retry, busy }: SideAnswer & {
  time: (ms: number) => string;
  retry?: () => void;
  busy: boolean;
  onAddNote: (text: string) => void; onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const toggleLabel = expanded ? t("Свернуть помощника") : t("Развернуть помощника");
  const source = message?.replyToLine ?? line;
  const stamp = source ? time(source.startMs) : "";
  const highlight = expanded && (hover || focus);
  const rail = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (reveal) setExpanded(true); }, [reveal]);
  useLayoutEffect(() => { if (rail.current) rail.current.scrollTop = 0; }, [message?.id]);
  useLayoutEffect(() => {
    if (!highlight || !line) return;
    const target = rail.current?.closest("main")?.querySelector(`[data-line-id="${CSS.escape(line.id)}"]`);
    target?.classList.add("quote-target");
    return () => { target?.classList.remove("quote-target"); };
  }, [line?.id, highlight]);
  return <aside ref={rail} className="pinned-rail" aria-labelledby="pinned-title">
    <div className="pinned-card">
      <div className="pinned-heading">
        <h2 id="pinned-title" data-waiting={message?.state === "streaming" && !message.text || undefined}><Icon name="assistant" />{t("assistant")}</h2>
        {!expanded && stamp && <time>{stamp}</time>}
        <IconButton id="pinned-toggle" className="pinned-toggle" icon="chevron" size="small"
          title={toggleLabel} aria-label={toggleLabel} aria-expanded={expanded} aria-controls="pinned-answer"
          onClick={() => setExpanded(!expanded)} />
        <IconButton className="return-reply" icon="timeline" size="small" title={t("Вернуть в ленту")} aria-label={t("Вернуть в ленту")} onClick={onReturn} />
      </div>
      <div id="pinned-answer" className="pinned-fold" inert={!expanded}>
        <div><div className="pinned-content">
          {line && source ? <Button className="pinned-quote" variant="quiet" title={t("Перейти к реплике")}
            onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
            onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onClick={() => onJump(line.id)}>
            <QuoteMark />
            <span><strong><time>{stamp}</time>{source.text !== line.text ? t("Ответ на исходную реплику") : source.source === "remote" ? t("Собеседники") : t("Вы")}</strong>
              <span>{source.text}</span></span>
          </Button> : (source || question) && <div className="pinned-quote">
            <QuoteMark />
            <span><strong>{source ? t("Ответ на исходную реплику") : t("Ваш запрос")}</strong>{source?.text || question}</span>
          </div>}
          <div aria-live="polite">
            {message ? <Reply key={message.id} pinned message={message} onError={onError} onAddNote={onAddNote} />
              : <p className="side-placeholder">{t("Здесь появится ответ на ваш вопрос или подсказка к реплике.")}</p>}
          </div>
          {retry && <Button size="compact" variant="secondary" disabled={busy} onClick={retry}>{message?.kind === "research" ? t("Повторить с поиском") : t("Повторить запрос")}</Button>}
        </div></div>
      </div>
    </div>
  </aside>;
}
