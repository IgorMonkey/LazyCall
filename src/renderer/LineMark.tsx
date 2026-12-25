import { useRef, useState } from "react";
import type { MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { freshItem } from "./Results";
import { Button, Icon } from "./ui";
import "./line-mark.css";

const kinds = ["decision", "task", "question"] as const;
const labels = { decision: "Решение", task: "Задача", question: "Открытый вопрос" };
const drafts = { decision: "Черновик решения", task: "Черновик задачи", question: "Черновик вопроса" };

export function Speaker({ source, bubble }: Pick<TranscriptLine, "source"> & { bubble: boolean }) {
  const { t } = useI18n();
  return <span className="speaker">
    {bubble && <svg className="speaker-shape" aria-hidden="true" viewBox="0 0 110 34" preserveAspectRatio="none">
      <path vectorEffect="non-scaling-stroke" d={source === "self"
        ? "M17 2 Q48 0 90 2 C116 3 114 23 98 26 Q98 29 104 33 Q91 32 84 27 Q45 29 18 27 C-4 26 -4 3 17 2Z"
        : "M15 2 Q52 0 96 2 C113 3 114 25 95 26 Q58 29 24 27 Q19 31 9 33 Q13 29 13 26 C-3 25 -4 4 15 2Z"} />
    </svg>}
    <span>{source === "self" ? t("Вы") : t("Собеседники")}</span>
  </span>;
}

export function LineMark({ line, results, onSave, onError, onOpenResults }: {
  line: TranscriptLine;
  results: MeetingResults;
  onSave: (value: MeetingResults) => Promise<MeetingResults>;
  onError: (message: string) => void;
  onOpenResults: () => void;
}) {
  const { t } = useI18n();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const mark = results.items.find(item => item.author === "user" && item.status !== "rejected" &&
    item.evidenceIds.length === 1 && item.evidenceIds[0] === line.id);
  const close = () => {
    trigger.current?.focus({ preventScroll: true });
    setOpen(false);
  };
  const add = async (type: ResultItem["type"]) => {
    close();
    if (mark || saving) return;
    setSaving(true);
    // The full line stays available as evidence even when it exceeds the item limit.
    const text = line.text.trim();
    const item = {
      ...freshItem(type),
      text: text.length > 4000 ? text.slice(0, 3999).replace(/[\uD800-\uDBFF]$/, "") + "…" : text,
      evidenceIds: [line.id]
    };
    try {
      await onSave({ ...results, items: [...results.items, item] });
    } catch {
      onError("Не удалось добавить пункт. Повторите попытку.");
    } finally {
      setSaving(false);
    }
  };
  const confirmed = mark?.status === "confirmed" && !mark.evidenceStale;
  const label = mark ? (confirmed ? labels : drafts)[mark.type] : saving ? "Сохраняем…" : "В итоги";
  return <div className="line-mark"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => { if (open && event.key === "Escape") { event.stopPropagation(); close(); } }}>
    <Button ref={trigger} variant="quiet" size="compact" className="speaker-trigger"
      aria-label={[line.source === "self" ? t("Вы") : t("Собеседники"), t(label)].join(" — ")}
      aria-expanded={mark ? undefined : open} aria-disabled={saving} title={mark ? t("Итоги встречи") : t("Добавить реплику в итоги")}
      onClick={() => { if (mark) onOpenResults(); else if (!saving) setOpen(!open); }}>
      <Speaker source={line.source} bubble />
      {!mark && !saving && <Icon name="plus" />}
      {confirmed && <Icon name="check" />}
      {(mark || saving) && <span className="line-mark-status" role="status">{t(label)}</span>}
    </Button>
    {open && !mark && kinds.map(type => <Button key={type} variant="quiet" size="compact" onClick={() => void add(type)}>{t(labels[type])}</Button>)}
  </div>;
}
