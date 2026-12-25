import { useState, type ReactNode } from "react";
import type { AssistantMessage } from "../shared";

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
