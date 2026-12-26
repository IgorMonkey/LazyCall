import { useState, type ReactNode } from "react";
import type { AssistantMessage } from "../shared";
import { Icon } from "./icons";
import { assistantActivity } from "./assistant-activity";
import { useI18n } from "./i18n";

export function ReplyActivity({ message }: { message: AssistantMessage }) {
  const { t } = useI18n();
  return <span className="secondary-label reply-activity" role="status">
    {!message.text && <Icon name="assistant" />}{assistantActivity(message, t)}
  </span>;
}

// Key by reply ID. Moving a populated reply to another view mounts it with
// text already present, so only the original wait → first words can fade in.
export function ReplyText({ message, children, className }: {
  message: AssistantMessage;
  children: ReactNode;
  className?: string;
}) {
  const [waitingAtMount] = useState(message.state === "streaming" && !message.text);
  return <div className={className} data-arrival={waitingAtMount && message.state !== "error" && !!message.text || undefined}>
    {children}
  </div>;
}
