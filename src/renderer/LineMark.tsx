import { useRef, useState } from "react";
import type { MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { useI18n } from "./i18n";
import { freshItem } from "./Results";
import { Button } from "./ui";
import "./line-mark.css";

const kinds = ["decision", "task", "question"] as const;
const labels = { decision: "Решение", task: "Задача", question: "Открытый вопрос" };
const drafts = { decision: "Черновик решения", task: "Черновик задачи", question: "Черновик вопроса" };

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
  const icon = confirmed ? "check" : mark || saving ? undefined : open ? "close" : "plus";
  return <div className={"line-mark" + (!mark && !open && !saving ? " is-available" : "")}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => { if (open && event.key === "Escape") { event.stopPropagation(); close(); } }}>
    <Button ref={trigger} variant="quiet" size="compact" icon={icon}
      aria-expanded={mark ? undefined : open} aria-disabled={saving} title={mark ? t("Итоги встречи") : t("Добавить реплику в итоги")}
      onClick={() => { if (mark) onOpenResults(); else if (!saving) setOpen(!open); }}>
      {t(label)}
    </Button>
    {open && !mark && kinds.map(type => <Button key={type} variant="quiet" size="compact" onClick={() => void add(type)}>{t(labels[type])}</Button>)}
  </div>;
}
