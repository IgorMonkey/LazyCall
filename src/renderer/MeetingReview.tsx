import { useEffect, useMemo, useRef, useState } from "react";
import type { AssistantMessage, MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { codexTaskPrompt, taskDestinations, taskTitle } from "../task-handoff";
import { CodexHandoff, ProjectChat } from "./CodexHandoff";
import { ResultEditor } from "./Results";
import { FrameThumbnail } from "./FrameViewer";
import type { useMeetingFrames } from "./useMeetingFrames";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { MessageText } from "./MessageText";
import { useI18n } from "./i18n";
import { Button, Checkbox, Field, Icon, Input, TextArea } from "./ui";
import "./meeting-review.css";

interface ReviewProps {
  shots: ReturnType<typeof useMeetingFrames>;
  weeklyReport?: boolean;
  completion: React.ReactNode;
  open: boolean;
  results: MeetingResults;
  lines: TranscriptLine[];
  note: string;
  project?: string;
  projectId?: string;
  goal?: string;
  startedAt: string;
  summary?: AssistantMessage;
  pending: boolean;
  connected: boolean;
  busy: boolean;
  onSave: (value: MeetingResults) => Promise<MeetingResults>;
  onRetry?: () => Promise<void>;
  saved: boolean;
  onLock: (locked: boolean) => void;
  onCancel: () => Promise<void>;
  beforeTransfer: () => Promise<void>;
  time: (ms: number) => string;
}

const groups = ["decision", "task", "question"] as const;
const selectable = (item: ResultItem) => item.status !== "rejected" && !item.evidenceStale;
const textLimit = 100_000;
type Transfer = keyof typeof taskDestinations | "title";

export function MeetingReview({ shots, weeklyReport, completion, open, results, lines, note, project, projectId, goal, startedAt, summary, pending, connected, busy, onSave, saved, onLock, onCancel, beforeTransfer, onRetry, time }: ReviewProps) {
  const { locale, t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const [retrying, setRetrying] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [showRejected, setShowRejected] = useState(false);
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
  useEffect(() => {
    if (!open || collision !== undefined) return;
    let active = true;
    // The title check is a convenience. It must not block offline handoff on a broken journal.
    void window.callme.taskTitleCollision(results.sessionId, locale)
      .then(value => { if (active) setLookup({ key, collision: value }); })
      .catch(() => { if (active) setLookup({ key, collision: false }); });
    return () => { active = false; };
  }, [open, key, collision, results.sessionId, locale]);
  const [transferring, setTransferring] = useState<Transfer>();
  const [handoff, setHandoff] = useState<{ title: string; body: string; prompt: string }>();
  const [notice, setNotice] = useState("");
  const [folder, setFolder] = useState("");
  useEffect(() => { setNotice(""); setFolder(""); }, [shots.selected, draft]);
  const byId = useMemo(() => new Map(open ? lines.map(line => [line.id, line]) : []), [open, lines]);
  useEffect(() => {
    if (open) heading.current?.focus();
    else setHandoff(undefined);
  }, [open, preview, handoff]);
  useEffect(() => {
    onLock(!!(editing || saving || transferring || retrying));
    return () => onLock(false);
  }, [editing, saving, transferring, retrying, onLock]);
  if (!open) return null;

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const items = groups.flatMap(type => results.items.filter(item => item.type === type && item.status !== "rejected"));
  // A corrected or edited fact must be explicitly selected again.
  const chosen = items.filter(item => selectable(item) && selected.get(item.id) === JSON.stringify(item));
  const candidates = items.filter(selectable);
  const rejected = results.items.filter(item => item.status === "rejected");
  const needsConfirmation = chosen.some(item => item.status === "draft");
  const select = (values: ResultItem[]) => {
    if (weeklyReport && values.length > selected.size) window.callme.reviewSelection(results.sessionId);
    setSelected(new Map(values.map(item => [item.id, JSON.stringify(item)])));
  };
  const notesOnly = !items.length && !!note.trim();
  const selectedNote = includedNote === note.trim() ? includedNote : "";
  const source = JSON.stringify([chosen, selectedNote]);
  const changed = !!draft && draft.source !== source;
  const generating = pending || retrying || summary?.state === "streaming";
  const locked = busy || generating || saving || !!editing;
  const attachments = shots.selected;
  const illustrated = attachments.length > 0;
  const samples = illustrated ? shots.frames.filter(frame => attachments.includes(frame.id)) :
    shots.frames.filter((_, i, list) => i === 0 || i === Math.floor(list.length / 2) || i === list.length - 1);
  const framePicker = shots.loadError ? <div className="review-intro">
    <span role="alert">{t("Не удалось загрузить список кадров.")}</span>
    <Button size="compact" onClick={shots.reload}>{t("Повторить")}</Button>
  </div> : shots.frames.length > 0 && <section className="review-frames" aria-label={t("Кадры встречи")}>
    <div>
      <Button size="compact" variant="quiet" icon="frames" disabled={locked || !!transferring}
        onClick={() => shots.open(samples[0]?.id ?? shots.frames[0].id)}>
        {illustrated ? t("Кадры в задаче ({count})", { count: attachments.length }) : t("Выбрать кадры ({count})", { count: shots.frames.length })}
      </Button>
      {illustrated && <Button size="compact" variant="quiet" disabled={locked || !!transferring}
        onClick={() => shots.setSelected([])}>{t("Убрать все кадры")}</Button>}
    </div>
    <div className="review-filmstrip">
      {samples.map(frame => <Button variant="quiet" size="compact" key={frame.id} disabled={locked || !!transferring}
        aria-label={t("Открыть кадр {time}", { time: time(frame.atMs) })} onClick={() => shots.open(frame.id)}>
        <FrameThumbnail sessionId={results.sessionId} frame={frame} /><time>{time(frame.atMs)}</time>
      </Button>)}
    </div>
  </section>;
  const retry = async () => {
    setRetrying(true);
    setSaveError("");
    try { await onRetry?.(); }
    catch { setSaveError("Не удалось составить итоги."); }
    finally { setRetrying(false); }
  };
  const defaultTitle = taskTitle(project, goal, startedAt, locale, collision);
  const prepare = async () => {
    if (locked) return;
    let reviewed = chosen;
    if (needsConfirmation) {
      // One revision for the entire selection. Never confirm changed evidence.
      const ids = new Set(chosen.map(item => item.id));
      setSaving(true);
      setSaveError("");
      try {
        const updated = await onSave({ ...results, items: results.items.map(item =>
          ids.has(item.id) && item.status === "draft" ? { ...item, status: "confirmed" } : item) });
        const confirmed = new Map(updated.items.filter(item => selectable(item) && item.status === "confirmed").map(item => [item.id, item]));
        reviewed = chosen.flatMap(item => confirmed.get(item.id) ?? []);
        if (reviewed.length !== chosen.length) throw Error();
        setSelected(new Map(reviewed.map(item => [item.id, JSON.stringify(item)])));
      } catch {
        setSaveError("Не удалось сохранить итоги.");
        return;
      } finally { setSaving(false); }
    }
    if (!draft || changed) {
      const title = draft?.title ?? defaultTitle;
      const body = reviewed.map(item => {
        const times = item.evidenceIds.flatMap(id => {
          const line = byId.get(id);
          return line ? [time(line.startMs)] : [];
        });
        const sourceTimes = times.length ? " (" + times.join(", ") + ")" : "";
        const details = resultDetails(item);
        return labels[item.type] + sourceTimes + " — " + item.text + (details ? "\n" + details : "");
      });
      if (selectedNote) body.push(t("Заметки") + "\n" + selectedNote);
      setDraft({ source: JSON.stringify([reviewed, selectedNote]), title, body: body.join("\n\n") });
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
    setFolder("");
    try {
      if (target === "codex") {
        await beforeTransfer();
        if (illustrated) await window.callme.openTaskInCodex(text, locale, results.sessionId, attachments);
        else await window.callme.openTaskInCodex(text, locale);
        setHandoff({ title, body, prompt: codexTaskPrompt(locale, attachments.length) });
      } else if (target === "markdown" && illustrated) {
        const path = await window.callme.saveTaskBundle(text, locale, results.sessionId, attachments);
        if (path) setFolder(path);
        else setNotice("Сохранение отменено");
      } else if (target === "markdown") {
        const saved = await window.callme.saveTaskMarkdown(text, reviewedSession);
        setNotice(saved ? "Файл Markdown сохранён" : "Сохранение отменено");
      } else {
        await window.callme.copyText(text, reviewedSession);
        setNotice(target === "title" ? "Название скопировано" : "Задача скопирована");
      }
    } catch {
      setNotice(illustrated && (target === "codex" || target === "markdown") ? "Не удалось передать задачу с кадрами. Проверьте выбор кадров или скопируйте текст." :
        target === "codex" ? "Не удалось открыть Codex. Проверьте установку или скопируйте задачу." :
        target === "markdown" ? "Не удалось сохранить файл. Попробуйте ещё раз." : "Не удалось скопировать. Попробуйте ещё раз.");
    } finally { setTransferring(undefined); }
  };

  return <main className="meeting-review" aria-labelledby="review-heading">
    <div className="review-sheet">
      <header className="review-header">
        {completion}
        <h2 id="review-heading" ref={heading} tabIndex={-1}>{handoff ? t("Черновик для Codex") : preview ? t("Черновик задачи") : t("Итоги встречи")}</h2>
      </header>
      {handoff ? <>
        <div className="review-handoff">
          <div className="handoff-file"><Icon name="file" /><strong>task.md</strong><span>{illustrated ? t("Приложено кадров: {count}", { count: attachments.length }) : t("Только текст задачи")}</span></div>
          <h3>{handoff.title}</h3>
          <p>{handoff.body}</p>
          <div className="handoff-prompt">
            <strong>{t("Текст запроса")}</strong>
            <p>{handoff.prompt}</p>
          </div>
        </div>
        <div className="review-actions">
          <span role="status">{t("Откройте Codex, проверьте запрос и отправьте его сами.")} {saved && t("Задача сохранена в task.md. LazyCall можно закрыть.")}</span>
          <Button variant="quiet" onClick={() => setHandoff(undefined)}>{t("Вернуться к задаче")}</Button>
          <Button onClick={() => { setHandoff(undefined); setPreview(false); }}>{t("Готово")}</Button>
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
        {framePicker}
        <p className="review-destination" id="task-codex-help">{illustrated ?
          t("В папку задачи и в черновик Codex попадут task.md и выбранные JPEG. В буфер обмена попадёт только текст.") :
          t("Для текущего чата скопируйте задачу и вставьте её в чат. «Открыть в Codex» создаст черновик в отдельной папке с task.md.")}</p>
        {!illustrated && <p className="review-destination">{t("Правки задачи хранятся в этом окне. Чтобы оставить копию, сохраните Markdown.")}</p>}
        {projectId && <ProjectChat key={projectId} projectId={projectId} />}
        <div className="review-actions review-transfer">
          <Button variant="quiet" disabled={!!transferring} onClick={() => setPreview(false)}>{t("К выбору пунктов")}</Button>
          <Button variant={illustrated ? "primary" : "secondary"} loading={transferring === "markdown"} disabled={unavailable || markdown.length > textLimit} onClick={() => void transfer("markdown")}>{illustrated ? t("Сохранить с кадрами") : t("Сохранить Markdown")}</Button>
          <Button aria-describedby="task-codex-help" loading={transferring === "codex"} disabled={unavailable || markdown.length > textLimit} onClick={() => void transfer("codex")}>{t("Открыть в Codex")}</Button>
          <Button variant={illustrated ? "quiet" : "primary"} loading={transferring === "clipboard"} disabled={unavailable || plainText.length > textLimit} onClick={() => void transfer("clipboard")}>{illustrated ? t("Скопировать текст") : t("Скопировать задачу")}</Button>
          <p role="status">{folder ? t("Задача и кадры сохранены в папке {path}", { path: folder }) : notice && t(notice)}</p>
        </div>
      </> : <>
        {generating && <div className="review-progress">
          <div className="review-intro">
            <div role="status">
              <strong className="activity-label">{t("Составляем итоги…")}</strong>
              <p>{t("Ищем решения, задачи и открытые вопросы в расшифровке.")}</p>
            </div>
            {summary?.state === "streaming" && <Button size="compact" icon="stop" onClick={() => void onCancel().catch(() => setSaveError("Не удалось остановить разбор."))}>{t("stop")}</Button>}
          </div>
          {!items.length && <div className="review-placeholders" aria-hidden="true">
            {groups.map(group => <div key={group}><span>{labels[group]}</span><i /><i /></div>)}
          </div>}
        </div>}
        {!generating && <div className="review-intro">
          <p role="status">{summary?.state === "error" ? t("Не удалось составить итоги.") :
            results.transcriptStale ? t("Расшифровка исправлена. Проверьте отмеченные пункты перед подтверждением.") :
            items.length ? t("Выберите пункты для задачи. Нажмите на время, чтобы свериться с разговором.") :
            !lines.length ? t("Речь не распознана. Можно добавить пункты вручную.") :
            !connected ? t("Помощник не подключён. Можно добавить пункты вручную.") :
            summary?.state === "done" ? t("В итоге нет отдельных пунктов. Можно добавить их вручную.") : t("Добавьте пункты вручную или составьте итоги с помощником.")}</p>
          {onRetry && <Button variant="quiet" icon="refresh" size="compact" disabled={locked} onClick={retry}
            title={t("Помощник заново прочитает расшифровку и добавит новые пункты. Подтверждённые сохранятся.")}>
            {summary?.state === "error" ? t("Повторить запрос") : summary || results.transcriptStale ? t("Пересобрать итоги по расшифровке") : t("Составить итоги")}</Button>}
        </div>}
        {summary?.state === "done" && !results.transcriptStale && <section className="review-summary" aria-label={t("Краткий итог")}><MessageText text={summary.text} /></section>}
        {(!generating || items.length > 0) && <>
          {framePicker}
          <div className="review-tools">
            {candidates.length > 0 && <Button size="compact" variant="text" disabled={locked}
              onClick={() => select(chosen.length === candidates.length ? [] : candidates)}>
              {chosen.length === candidates.length ? t("Снять выбор") : t("Выбрать все")}</Button>}
            {!!rejected.length && <Button size="compact" variant="quiet" aria-expanded={showRejected} disabled={locked}
              onClick={() => setShowRejected(!showRejected)}>{t("Отклонено: {count}", { count: rejected.length })}</Button>}
            <Button icon="plus" size="compact" variant="quiet" disabled={locked} onClick={() => setEditing("new")}>{t("Добавить пункт")}</Button>
          </div>
          {editing === "new" && <ResultEditor results={results} lines={lines} onSave={onSave} onClose={() => setEditing(undefined)} />}
          {(items.length > 0 || showRejected && rejected.length > 0) && <div className="review-list">{(showRejected ? [...items, ...rejected] : items).map(item => {
            if (editing === item.id) return <ResultEditor key={item.id} item={item} results={results} lines={lines} onSave={onSave} onClose={() => setEditing(undefined)} />;
            const checked = selectable(item) && selected.get(item.id) === JSON.stringify(item);
            return <div key={item.id} className="review-row">
              <Checkbox id={"review-" + item.id} disabled={locked || !selectable(item)} checked={checked}
                onChange={event => select(event.target.checked ? [...chosen, item] : chosen.filter(other => other.id !== item.id))}>
                <span>{labels[item.type]}{(item.status !== "confirmed" || item.evidenceStale) && <em>{item.status === "rejected" ? t("Отклонено") : item.evidenceStale ? t("Проверьте исправленную реплику") : t("Черновик")}</em>}</span>
                <strong>{item.text}</strong>
                {resultDetails(item) && <span>{resultDetails(item)}</span>}
              </Checkbox>
              <ResultEvidence quotes={item.evidenceIds.flatMap(id => byId.get(id) ?? [])} missing={!!item.evidenceIds.length} time={time}>
                <Button size="compact" variant="quiet" disabled={locked} onClick={() => setEditing(item.id)}>{t("Изменить")}</Button>
              </ResultEvidence>
            </div>;
          })}</div>}
        </>}
        {note.trim() && <div className="review-note">
          <Checkbox checked={!!selectedNote} disabled={locked} onChange={event => {
            if (weeklyReport && event.target.checked) window.callme.reviewSelection(results.sessionId);
            setIncludedNote(event.target.checked ? note.trim() : "");
          }}>{t("Включить заметки в задачу")}</Checkbox>
          <p>{note}</p>
        </div>}
        {saveError && <p role="alert">{t(saveError)}</p>}
        {!generating && !editing && <div className="review-actions review-next">
          <div>
            {items.length > 0 && <strong>{t("Выбрано пунктов: {count}", { count: chosen.length })}</strong>}
            {needsConfirmation && project && <p>{t("Подтверждённые решения и задачи войдут в контекст проекта.")}</p>}
            {changed && <p role="status">{t("Новый выбор заменит текст черновика.")}</p>}
          </div>
          <CodexHandoff projectId={projectId} saved={saved} onLock={onLock} sessionId={results.sessionId} disabled={locked || collision === undefined} defaultTitle={defaultTitle} beforeTransfer={beforeTransfer} />
          <Button variant="primary" loading={saving || (!draft && collision === undefined)} disabled={locked} onClick={prepare}>{needsConfirmation ? t("Подтвердить и подготовить задачу") : draft && !changed ? t("Открыть черновик") : notesOnly && selectedNote ? t("Создать из заметок") : chosen.length || selectedNote ? t("Подготовить задачу") : t("Написать задачу вручную")}</Button>
        </div>}
      </>}
    </div>
  </main>;
}
