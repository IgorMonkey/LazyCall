import { useState, type ReactNode } from "react";
import type { ResultItem, TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { Button } from "./ui";

type Quote = Pick<TranscriptLine, "id" | "text" | "startMs"> & Partial<Pick<TranscriptLine, "source" | "originalText">>;

export function resultDetails(item: Pick<ResultItem, "assignee" | "dueDate">) {
  return [item.assignee, item.dueDate].filter(Boolean).join(", ");
}

export function ResultEvidence({ quotes, missing, time, children, detail, disclosure }: {
  detail?: ReactNode;
  disclosure?: { expanded: boolean; toggle: () => void };
  quotes: Quote[];
  missing?: boolean;
  time: (ms: number) => string;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { expanded, toggle } = disclosure ?? { expanded: open, toggle: () => setOpen(!open) };
  return <>
    <div className="review-row-actions">
      {quotes.length ? <Button size="compact" variant="text" aria-expanded={expanded} onClick={toggle}>
        {time(quotes[0].startMs)}{quotes.length > 1 && " (" + t("реплик: {count}", { count: quotes.length }) + ")"}
      </Button> : missing ? <span>{t("Реплика недоступна")}</span> : null}
      {children}
    </div>
    {expanded && quotes.length > 0 && <div className="review-quotes">{quotes.map(line =>
      <div key={line.id}>
        <span>{time(line.startMs)} {line.source && (line.source === "self" ? t("Вы") : t("Собеседники"))}</span>
        <p>{line.text}</p>
        {line.originalText && <p>{t("Исходное распознавание")} — {line.originalText}</p>}
      </div>
    )}{detail}</div>}
  </>;
}
