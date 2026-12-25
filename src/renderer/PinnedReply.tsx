import { useLayoutEffect, useRef, useState } from "react";
import type { AssistantMessage, TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { Reply } from "./Reply";
import { Button, Icon, IconButton } from "./ui";

export function PinnedReply({ message, line, time, onJump, onReturn, onAddNote, onError }: {
  message: AssistantMessage; line: TranscriptLine; time: (ms: number) => string;
  onJump: (id: string) => void; onReturn: () => void;
  onAddNote: (text: string) => void; onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const source = message.replyToLine ?? line;
  const stamp = time(source.startMs);
  const highlight = expanded && (hover || focus);
  useLayoutEffect(() => { toggle.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => {
    if (!highlight) return;
    const target = toggle.current?.closest("main")?.querySelector(`[data-line-id="${CSS.escape(line.id)}"]`);
    target?.classList.add("quote-target");
    return () => { target?.classList.remove("quote-target"); };
  }, [line.id, highlight]);
  return <aside className="pinned-rail" aria-label={t("assistant")}>
    <div className="pinned-card">
      <div className="pinned-heading">
        <Button ref={toggle} id="pinned-toggle" className="pinned-toggle" variant="quiet" icon="assistant"
          aria-expanded={expanded} aria-controls="pinned-answer" onClick={() => setExpanded(!expanded)}>
          {t("assistant")}<time>{stamp}</time><Icon name="chevron" />
        </Button>
        <IconButton className="return-reply" icon="timeline" size="small" title={t("Вернуть в ленту")} aria-label={t("Вернуть в ленту")} onClick={onReturn} />
      </div>
      <div id="pinned-answer" className="pinned-fold" inert={!expanded}>
        <div><div className="pinned-content">
          <Button className="pinned-quote" variant="quiet" title={t("Перейти к реплике")}
            onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
            onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onClick={() => onJump(line.id)}>
            <span aria-hidden="true">“</span>
            <span><strong><time>{stamp}</time>{source.text !== line.text ? t("Ответ на исходную реплику") : source.source === "remote" ? t("Собеседники") : t("Вы")}</strong>
              <span>{source.text}</span></span>
          </Button>
          <div aria-live="polite">
            <Reply pinned message={message} onError={onError} onAddNote={onAddNote} />
          </div>
        </div></div>
      </div>
    </div>
  </aside>;
}
