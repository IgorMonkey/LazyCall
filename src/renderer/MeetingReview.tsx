import { useEffect, useMemo, useRef, useState } from "react";
import type { AssistantMessage, MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { codexTaskPrompt, taskDestinations, taskTitle } from "../task-handoff";
import { setResultStatus } from "./Results";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { MessageText } from "./MessageText";
import { useI18n } from "./i18n";
import { Button, Checkbox, Field, Icon, Input, TextArea } from "./ui";
import "./meeting-review.css";

interface ReviewProps {
  weeklyReport?: boolean;
  completion: React.ReactNode;
  open: boolean;
  results: MeetingResults;
  lines: TranscriptLine[];
  note: string;
  project?: string;
  goal?: string;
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
const textLimit = 100_000;
type Transfer = keyof typeof taskDestinations | "title";

export function MeetingReview({ weeklyReport, completion, open, results, lines, note, project, goal, startedAt, summary, pending, connected, busy, onSave, onEdit, onRetry, time }: ReviewProps) {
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
  const [lookup, setLookup] = useState<{ key: string; collision: boolean }>();
  const key = JSON.stringify([results.sessionId, locale, project, goal]);
  const collision = lookup?.key === key ? lookup.collision : undefined;
  const hasDraft = !!draft;
  useEffect(() => {
    if (!open || hasDraft || collision !== undefined) return;
    let active = true;
    // The title check is a convenience. It must not block offline handoff on a broken journal.
    void window.callme.taskTitleCollision(results.sessionId, locale)
      .then(value => { if (active) setLookup({ key, collision: value }); })
      .catch(() => { if (active) setLookup({ key, collision: false }); });
    return () => { active = false; };
  }, [open, hasDraft, key, collision, results.sessionId, locale]);
  const [transferring, setTransferring] = useState<Transfer>();
  const [handoff, setHandoff] = useState<{ title: string; body: string; prompt: string }>();
  const [notice, setNotice] = useState("");
  const byId = useMemo(() => new Map(open ? lines.map(line => [line.id, line]) : []), [open, lines]);
  useEffect(() => {
    if (open) heading.current?.focus();
    else setHandoff(undefined);
  }, [open, preview, handoff]);
  if (!open) return null;

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const items = groups.flatMap(type => results.items.filter(item => item.type === type && item.status !== "rejected"));
  // A corrected or edited fact must be explicitly selected again.
  const chosen = items.filter(item => selectable(item) && selected.get(item.id) === JSON.stringify(item));
  const notesOnly = !items.length && !!note.trim();
  const selectedNote = includedNote === note.trim() ? includedNote : "";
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
    if (!draft || changed) {
      const title = draft?.title ?? taskTitle(project, goal, startedAt, locale, collision);
      const body = chosen.map(item => {
        const times = item.evidenceIds.flatMap(id => {
          const line = byId.get(id);
          return line ? [time(line.startMs)] : [];
        });
        const sourceTimes = times.length ? " (" + times.join(", ") + ")" : "";
        const details = resultDetails(item);
        return labels[item.type] + sourceTimes + " — " + item.text + (details ? "\n" + details : "");
      });
      if (selectedNote) body.push(t("Заметки") + "\n" + selectedNote);
      setDraft({ source, title, body: body.join("\n\n") });
    }
    setNotice("");
    setPreview(true);
  };
  const title = draft?.title.trim() ?? "";
  const body = draft?.body.trim() ?? "";
  const plainText = title + "\n\n" + body;
  const markdown = "# " + plainText;
  const titleUnavailable = busy || !!transferring || changed || !title || title.length > textLimit;
  const unavailable = titleUnavailable || !body;
  const transfer = async (target: Transfer) => {
    if (target === "title" ? titleUnavailable : unavailable) return;
    const text = target === "title" ? title : taskDestinations[target].format === "markdown" ? markdown : plainText;
    const reviewedSession = weeklyReport && target !== "title" && (chosen.length || selectedNote) ? results.sessionId : undefined;
    if (text.length > textLimit) return;
    setTransferring(target);
    setNotice("");
    try {
      if (target === "codex") {
        await window.callme.openTaskInCodex(text, locale);
        setHandoff({ title, body, prompt: codexTaskPrompt(locale) });
      } else if (target === "markdown") {
        const saved = await window.callme.saveTaskMarkdown(text, reviewedSession);
        setNotice(saved ? "Файл Markdown сохранён" : "Сохранение отменено");
      } else {
        await window.callme.copyText(text, reviewedSession);
        setNotice(target === "title" ? "Название скопировано" : "Задача скопирована");
      }
    } catch {
      setNotice(target === "codex" ? "Не удалось открыть Codex. Проверьте установку или скопируйте задачу." :
        target === "markdown" ? "Не удалось сохранить файл. Попробуйте ещё раз." : "Не удалось скопировать. Попробуйте ещё раз.");
    } finally { setTransferring(undefined); }
  };

  return <main className="meeting-review" aria-labelledby="review-heading">
    <div className="review-sheet">
      <header className="review-header">
        {completion}
        <h2 id="review-heading" ref={heading} tabIndex={-1}>{handoff ? t("Черновик для Codex") : preview ? t("Черновик задачи") : t("Что берём в работу?")}</h2>
      </header>
      {handoff ? <>
        <div className="review-handoff">
          <div className="handoff-file"><Icon name="file" /><strong>task.md</strong><span>{t("Только текст задачи")}</span></div>
          <h3>{handoff.title}</h3>
          <p>{handoff.body}</p>
          <div className="handoff-prompt">
            <strong>{t("Текст запроса")}</strong>
            <p>{handoff.prompt}</p>
          </div>
        </div>
        <div className="review-actions">
          <span role="status">{t("Проверьте черновик в Codex. Сообщение не отправлено.")}</span>
          <Button onClick={() => setHandoff(undefined)}>{t("Вернуться к задаче")}</Button>
        </div>
      </> : preview && draft ? <>
        <Field id="task-title" label={t("Название задачи")}>
          <div className="review-title">
            <Input id="task-title" aria-describedby="task-title-help" value={draft.title} disabled={!!transferring} onChange={event => { setDraft({ ...draft, title: event.target.value }); setNotice(""); }} />
            <Button loading={transferring === "title"} disabled={titleUnavailable} onClick={() => void transfer("title")}>{t("Скопировать название")}</Button>
          </div>
          <p id="task-title-help">{t("Чат может выбрать своё название. В Markdown название станет заголовком.")}</p>
        </Field>
        <Field id="task-description" label={t("Описание задачи")}>
          <TextArea id="task-description" rows={10} value={draft.body} disabled={!!transferring} onChange={event => { setDraft({ ...draft, body: event.target.value }); setNotice(""); }} />
        </Field>
        {plainText.length > textLimit ? <p role="alert">{t("Сократите текст до 100 000 символов вместе с названием.")}</p> :
          markdown.length > textLimit && <p role="alert">{t("Для Markdown оставьте два символа перед названием.")}</p>}
        {changed && <p role="alert">{t("Итоги изменились. Проверьте выбор и соберите черновик заново.")}</p>}
        <p className="review-destination" id="task-codex-help">{t("Для нового чата Codex получит путь к отдельной папке только с task.md. Папка проекта не откроется.")}</p>
        <div className="review-actions review-transfer">
          <Button variant="quiet" disabled={!!transferring} onClick={() => setPreview(false)}>{t("К выбору пунктов")}</Button>
          <Button loading={transferring === "markdown"} disabled={unavailable || markdown.length > textLimit} onClick={() => void transfer("markdown")}>{t("Сохранить Markdown")}</Button>
          <Button aria-describedby="task-codex-help" loading={transferring === "codex"} disabled={unavailable || markdown.length > textLimit} onClick={() => void transfer("codex")}>{t("Открыть в Codex")}</Button>
          <Button variant="primary" loading={transferring === "clipboard"} disabled={unavailable || plainText.length > textLimit} onClick={() => void transfer("clipboard")}>{t("Скопировать задачу")}</Button>
          <p role="status">{notice && t(notice)}</p>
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
              if (weeklyReport && event.target.checked) window.callme.reviewSelection(results.sessionId);
              if (event.target.checked) next.set(item.id, key); else next.delete(item.id);
              setSelected(next);
            }}>
              <span>{labels[item.type]}{!allowed && <em>{item.evidenceStale ? t("Проверьте исправленную реплику") : t("Черновик")}</em>}</span>
              <strong>{item.text}</strong>
              {resultDetails(item) && <span>{resultDetails(item)}</span>}
            </Checkbox>
            <ResultEvidence quotes={item.evidenceIds.flatMap(id => byId.get(id) ?? [])} missing={!!item.evidenceIds.length} time={time}>
              {!allowed && <Button size="compact" loading={saving === item.id} disabled={busy || !!saving}
                onClick={() => void confirm(item.id)}>{t("Подтвердить")}</Button>}
            </ResultEvidence>
            {saveError === item.id && <p role="alert">{t("Не удалось сохранить итоги.")}</p>}
          </div>;
        })}</div>}
        {note.trim() && <div className="review-note">
          <Checkbox checked={!!selectedNote} onChange={event => {
            if (weeklyReport && event.target.checked) window.callme.reviewSelection(results.sessionId);
            setIncludedNote(event.target.checked ? note.trim() : "");
          }}>{t("Включить заметки в задачу")}</Checkbox>
          <p>{note}</p>
        </div>}
        {changed && <p role="status">{t("Новый выбор заменит текст черновика.")}</p>}
        <div className="review-actions">
          {items.length > 0 && <span>{t("Выбрано пунктов: {count}", { count: chosen.length })}</span>}
          <Button variant="primary" loading={!draft && collision === undefined} disabled={busy || !!saving} onClick={prepare}>{draft && !changed ? t("Открыть черновик") : notesOnly && selectedNote ? t("Создать из заметок") : chosen.length || selectedNote ? t("Подготовить задачу") : t("Написать задачу вручную")}</Button>
        </div>
      </>}
    </div>
  </main>;
}
