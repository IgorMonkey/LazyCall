import { memo, useState } from "react";
import type { AssistantMessage } from "../shared";
import { Button } from "./ui";
import { useI18n } from "./i18n";
import { MessageText } from "./MessageText";
import { ReplyText } from "./ReplyText";
import { assistantActivity } from "./assistant-activity";

const contextLabel = (message: AssistantMessage, t: (key: string, vars?: Record<string, string | number>) => string) => {
  const context = message.context;
  if (!context) return null;
  if (!context.projectName) return context.repository === "unavailable" ? { label: t("Папка проекта недоступна"), title: t("Папка проекта недоступна") } : null;
  const repository = context.repository === "connected" ? t("Папка подключена") : context.repository === "unavailable" ? t("Папка проекта недоступна") : t("Папка проекта не подключена");
  return { label: t("Проект: {name}", { name: context.projectName }), title: `${repository}; ${context.brief ? t("обзор передан") : t("обзор не подготовлен")}; ${t("документов: {count}", { count: context.documents })}` };
};

export const Reply = memo(function Reply({ message, inline, pinned, corrected, onPin, onAddNote, onError }: {
  message: AssistantMessage;
  inline?: boolean;
  pinned?: boolean;
  corrected?: boolean;
  onPin?: (id: string) => void;
  onAddNote: (text: string) => void;
  onError: (text: string) => void;
}) {
  const { t } = useI18n();
  const [display, setDisplay] = useState<"auto" | "full" | "closed">("auto");
  const collapsed = display === "closed";
  const [copied, setCopied] = useState(false);
  const context = contextLabel(message, t);
  const assistant = message.role === "assistant";
  const long = inline && assistant && (message.text.length > 420 || message.text.split("\n", 7).length > 6);
  const preview = long && display === "auto";
  const label = message.state === "error" ? t("Ответ прерван") : !assistant ? t("Ваш запрос") : message.kind === "summary" ? t("Итоги (черновик)") : message.kind === "research" ? t("Проверка") : pinned ? null : t("Можно ответить");
  function content() {
    if (!message.text) return message.state === "streaming" ? null : t("Ответ без текста.");
    if (!assistant) {
      if (message.kind === "summary") return t("Подвести итоги встречи");
      if (message.text.startsWith("Помоги ответить на последний вопрос собеседника.")) return t("Помоги ответить");
      return message.text;
    }
    const text = preview
      ? message.text.split("\n", 5).join("\n").slice(0, 360).replace(/[\uD800-\uDBFF]$/, "").trimEnd() + "…"
      : message.text;
    return <MessageText text={text} />;
  }
  const copy = async () => {
    try {
      await window.callme.copyText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { onError("Не удалось скопировать ответ."); }
  };
  return <article data-reply-id={message.id} className={"assistant-message message-" + message.role + " message-" + message.state}>
    <div className="assistant-message-label">
      {message.state === "error" ? <span role="alert" className="reply-error-label">{label}</span> : label}
      {message.state === "streaming" && <span className="secondary-label activity-label">{assistantActivity(message, t)}</span>}
      {assistant && context && <span className="secondary-label" title={context.title}>{context.label}</span>}
      {onPin && assistant && <Button size="compact" variant="quiet" className="pin-reply" icon="sidebar" onClick={() => onPin(message.id)}>{t("Показать сбоку")}</Button>}
      {inline && assistant && <Button size="compact" variant="quiet" aria-expanded={!collapsed} onClick={() => setDisplay(collapsed ? "full" : "closed")}>
        {collapsed ? t("Развернуть") : t("Свернуть")}
      </Button>}
    </div>
    {!collapsed && <>
      {(corrected || (!inline && !pinned && assistant && message.replyToLine)) && <p className="reply-original">{t("Ответ на исходную реплику")} «{message.replyToLine?.text}»</p>}
      <ReplyText className="assistant-message-text" message={message}>{content()}</ReplyText>
      {preview && <Button size="compact" variant="text" onClick={() => setDisplay("full")}>{t("Показать весь ответ")}</Button>}
      {assistant && !preview && message.state === "done" && message.text && <div className="assistant-message-actions"><Button size="compact" variant="quiet" onClick={() => void copy()}>{copied ? t("copied") : t("copy")}</Button><Button size="compact" variant="quiet" onClick={() => onAddNote(message.text)}>{t("addToNotes")}</Button></div>}
    </>}
    {inline && assistant && <span className="reply-status" role="status">{message.state === "done" ? t("Ответ готов") : ""}</span>}
  </article>;
});
