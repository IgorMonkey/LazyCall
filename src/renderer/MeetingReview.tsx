import { useEffect, useMemo, useRef, useState } from "react";
import type { AssistantMessage, MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { setResultStatus } from "./Results";
import { MessageText } from "./MessageText";
import { useI18n } from "./i18n";
import { Button, Checkbox, Field, Input, TextArea } from "./ui";
import "./meeting-review.css";

interface ReviewProps {
  open: boolean;
  results: MeetingResults;
  lines: TranscriptLine[];
  note: string;
  project?: string;
  startedAt: string;
  summary?: AssistantMessage;
  pending: boolean;
  connected: boolean;
  busy: boolean;
  onSave: (value: MeetingResults) => Promise<MeetingResults>;
  onRetry?: () => Promise<void>;
  onEdit: () => void;
  time: (ms: number) => string;
}

const groups = ["decision", "task", "question"] as const;
const selectable = (item: ResultItem) => item.status === "confirmed" && !item.evidenceStale;
const details = (item: ResultItem) => [item.assignee, item.dueDate].filter(Boolean).join(", ");

function Evidence({ item, byId, time, children }: {
  children: React.ReactNode;
  item: ResultItem;
  byId: Map<string, TranscriptLine>;
  time: ReviewProps["time"];
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const quotes = item.evidenceIds.flatMap(id => byId.get(id) ?? []);
  return <>
    <div className="review-row-actions">
      {quotes.length ? <Button size="compact" variant="text" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {time(quotes[0].startMs)}{quotes.length > 1 && " +" + (quotes.length - 1)}
      </Button> : item.evidenceIds.length ? <span>{t("Реплика недоступна")}</span> : null}
      {children}
    </div>
    {expanded && <div className="review-quotes">{quotes.map(line =>
      <div key={line.id}>
        <span>{time(line.startMs)} {line.source === "self" ? t("Вы") : t("Собеседники")}</span>
        <p>{line.text}</p>
        {line.originalText && <p>{t("Исходное распознавание")} — {line.originalText}</p>}
      </div>
    )}</div>}
  </>;
}

export function MeetingReview({ open, results, lines, note, project, startedAt, summary, pending, connected, busy, onSave, onEdit, onRetry, time }: ReviewProps) {
  const { locale, t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const [retrying, setRetrying] = useState(false);
  const [saving, setSaving] = useState("");
  const [saveError, setSaveError] = useState("");
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    setSelected(previous => {
      if (!previous.size) return previous;
      const next = new Map<string, string>();
      for (const item of results.items) {
        const saved = previous.get(item.id);
        if (saved && selectable(item) && saved === JSON.stringify(item)) next.set(item.id, saved);
      }
      return next.size === previous.size ? previous : next;
    });
  }, [results]);
  const [includedNote, setIncludedNote] = useState("");
  const [preview, setPreview] = useState(false);
  const [draft, setDraft] = useState<{ source: string; title: string; body: string }>();
  const [copy, setCopy] = useState<"idle" | "busy" | "done" | "error">("idle");
  const byId = useMemo(() => new Map(open ? lines.map(line => [line.id, line]) : []), [open, lines]);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, preview]);
  if (!open) return null;

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const items = groups.flatMap(type => results.items.filter(item => item.type === type && item.status !== "rejected"));
  // A corrected or edited fact must be explicitly selected again.
  const chosen = items.filter(item => selectable(item) && selected.get(item.id) === JSON.stringify(item));
  const notesOnly = !items.length && !!note.trim();
  const selectedNote = notesOnly || includedNote === note.trim() ? note.trim() : "";
  const source = JSON.stringify([chosen, selectedNote]);
  const changed = !!draft && draft.source !== source;
  const generating = pending || retrying || summary?.state === "streaming";
  const retry = async () => {
    setRetrying(true);
    try { await onRetry?.(); }
    catch { /* The failed state and retry action remain visible. */ }
    finally { setRetrying(false); }
  };
  const confirm = async (id: string) => {
    setSaving(id);
    setSaveError("");
    try {
      await onSave(setResultStatus(results, id, "confirmed"));
      requestAnimationFrame(() => document.getElementById("review-" + id)?.focus({ preventScroll: true }));
    } catch { setSaveError(id); }
    finally { setSaving(""); }
  };
  const prepare = () => {
    if (notesOnly) setIncludedNote(selectedNote);
    if (!draft || changed) {
      const date = new Date(startedAt);
      const suffix = Number.isFinite(date.getTime()) ? " (" + date.toLocaleDateString(locale, { day: "numeric", month: "long" }) + ")" : "";
      const subject = chosen.find(item => item.type === "task")?.text || t("Итоги встречи");
      const title = [project, subject.replace(/\s+/g, " ").trim().replace(/[.!]$/, "")].filter(Boolean).join(" — ") + suffix;
      const body = chosen.map(item => labels[item.type] + " — " + item.text + (details(item) ? "\n" + details(item) : ""));
      if (selectedNote) body.push(t("Заметки") + "\n" + selectedNote);
      setDraft({ source, title, body: body.join("\n\n") });
    }
    setCopy("idle");
    setPreview(true);
  };
  const plainText = draft ? draft.title.trim() + "\n\n" + draft.body.trim() : "";
  const tooLong = plainText.length > 100000;
  const copyDraft = async () => {
    if (!draft || changed) return;
    setCopy("busy");
    try {
      await window.callme.copyText(plainText);
      setCopy("done");
    } catch { setCopy("error"); }
  };

  return <main className="meeting-review" aria-labelledby="review-heading">
    <div className="review-sheet">
      <h2 id="review-heading" ref={heading} tabIndex={-1}>{preview ? t("Черновик задачи") : t("Что берём в работу?")}</h2>
      {preview && draft ? <>
        <p>{t("Проверьте текст перед копированием. Черновик доступен, пока открыта встреча.")}</p>
        <Field id="task-title" label={t("Название задачи")}>
          <Input id="task-title" value={draft.title} disabled={copy === "busy"} onChange={event => { setDraft({ ...draft, title: event.target.value }); setCopy("idle"); }} />
        </Field>
        <Field id="task-description" label={t("Описание задачи")}>
          <TextArea id="task-description" rows={10} value={draft.body} disabled={copy === "busy"} onChange={event => { setDraft({ ...draft, body: event.target.value }); setCopy("idle"); }} />
        </Field>
        {tooLong && <p role="alert">{t("Сократите текст до 100 000 символов вместе с названием.")}</p>}
        {changed && <p role="alert">{t("Итоги изменились. Проверьте выбор и соберите черновик заново.")}</p>}
        <div className="review-actions">
          <span role="status">{copy === "done" ? t("Задача скопирована") : copy === "error" ? t("Не удалось скопировать. Попробуйте ещё раз.") : ""}</span>
          <Button variant="quiet" disabled={copy === "busy"} onClick={() => setPreview(false)}>{t("К выбору пунктов")}</Button>
          <Button variant="primary" loading={copy === "busy"} disabled={busy || tooLong || changed || !draft.body.trim() || !draft.title.trim()} onClick={copyDraft}>{t("Скопировать задачу")}</Button>
        </div>
      </> : <>
        <div className="review-intro">
          <p role="status" className={generating ? "activity-label" : undefined}>{generating ? t("Составляем итоги…") : summary?.state === "error" ? t("Не удалось составить итоги.") :
            items.some(item => !selectable(item)) ? t("Проверьте черновики по репликам. Отметьте только то, что войдёт в задачу.") :
            items.length ? t("Выберите подтверждённые пункты. Нажмите на время, чтобы проверить реплику.") :
            !lines.length ? t("Речь не распознана. Можно добавить пункты вручную.") :
            !connected ? t("Помощник не подключён. Можно добавить пункты вручную.") :
            summary?.state === "done" ? t("В итоге нет отдельных пунктов. Можно добавить их вручную.") : t("Добавьте пункты вручную или составьте итоги с помощником.")}</p>
          {summary?.state === "error" && onRetry && <Button size="compact" disabled={busy} loading={retrying} onClick={retry}>{t("Повторить запрос")}</Button>}
          <Button size="compact" disabled={busy || !!saving} onClick={onEdit}>{t("Редактировать итоги")}</Button>
        </div>
        {summary?.state === "done" && !results.transcriptStale && <section className="review-summary" aria-label={t("Краткий итог")}><MessageText text={summary.text} /></section>}
        {items.length > 0 && <div className="review-list">{items.map(item => {
          const key = JSON.stringify(item);
          const allowed = selectable(item);
          return <div key={item.id} className="review-row">
            <Checkbox id={"review-" + item.id} disabled={!allowed} checked={allowed && selected.get(item.id) === key} onChange={event => {
              const next = new Map(selected);
              if (event.target.checked) next.set(item.id, key); else next.delete(item.id);
              setSelected(next);
            }}>
              <span>{labels[item.type]}{!allowed && <em>{item.evidenceStale ? t("Проверьте исправленную реплику") : t("Черновик")}</em>}</span>
              <strong>{item.text}</strong>
              {details(item) && <span>{details(item)}</span>}
            </Checkbox>
            <Evidence item={item} byId={byId} time={time}>
              {!allowed && <Button size="compact" loading={saving === item.id} disabled={busy || !!saving}
                onClick={() => void confirm(item.id)}>{t("Подтвердить")}</Button>}
            </Evidence>
            {saveError === item.id && <p role="alert">{t("Не удалось сохранить итоги.")}</p>}
          </div>;
        })}</div>}
        {note.trim() && <div className="review-note">
          {notesOnly ? <strong>{t("Заметки")}</strong> :
            <Checkbox checked={!!selectedNote} onChange={event => setIncludedNote(event.target.checked ? note.trim() : "")}>{t("Включить заметки в задачу")}</Checkbox>}
          <p>{note}</p>
        </div>}
        {changed && <p role="status">{t("Новый выбор заменит текст черновика.")}</p>}
        <div className="review-actions">
          {items.length > 0 && <span>{t("Выбрано пунктов: {count}", { count: chosen.length })}</span>}
          <Button variant="primary" disabled={busy || !!saving} onClick={prepare}>{draft && !changed ? t("Открыть черновик") : notesOnly && selectedNote ? t("Создать из заметок") : chosen.length || selectedNote ? t("Подготовить задачу") : t("Написать задачу вручную")}</Button>
        </div>
      </>}
    </div>
  </main>;
}
