import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AssistantMessage, MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { codexTaskPrompt, taskDestinations, taskTitle } from "../task-handoff";
import { CodexHandoff, ProjectChat } from "./CodexHandoff";
import { ResultEditor } from "./Results";
import { FrameThumbnail } from "./FrameViewer";
import type { useMeetingFrames } from "./useMeetingFrames";
import { makeDraft, useTaskDraft } from "./useTaskDraft";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { MessageText } from "./MessageText";
import { useI18n } from "./i18n";
import { Button, Checkbox, Field, Icon, IconButton, Input, TextArea } from "./ui";
import "./meeting-review.css";

interface ReviewProps {
  ref: React.Ref<() => Promise<boolean>>;
  shots: ReturnType<typeof useMeetingFrames>;
  resultTarget?: { sessionId: string; itemId: string };
  preview: boolean;
  setPreview: (value: boolean) => void;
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

export function MeetingReview({ ref, shots, preview, setPreview, resultTarget, weeklyReport, completion, open, results, lines, note, project, projectId, goal, startedAt, summary, pending, connected, busy, onSave, saved, onLock, onCancel, beforeTransfer, onRetry, time }: ReviewProps) {
  const { locale, t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const prepareButton = useRef<HTMLButtonElement>(null);
  const selectionTop = useRef(0);
  const description = useRef<HTMLTextAreaElement>(null);
  const editorPosition = useRef({ page: 0, text: 0, start: 0, end: 0 });
  const rememberEditor = () => {
    const field = description.current;
    if (field && viewport.current) editorPosition.current = {
      page: viewport.current.scrollTop, text: field.scrollTop, start: field.selectionStart, end: field.selectionEnd
    };
  };
  const [expandedSources, setExpandedSources] = useState<Set<string>>(new Set());
  const toggleSource = (id: string) => setExpandedSources(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const [summaryExpanded, setSummaryExpanded] = useState(false);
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
  const task = useTaskDraft(results, setSelected, setIncludedNote, shots);
  const { draft } = task;
  const discardDialog = useRef<HTMLDialogElement>(null);
  const pendingChoice = useRef<(discard: boolean) => void>(null);
  const [choice, setChoice] = useState<"replace" | "discard">();
  const replacing = choice === "replace";
  useLayoutEffect(() => {
    if (choice) discardDialog.current?.showModal();
  }, [choice]);
  const confirmDiscard = async (replace = false) => {
    if (!discardDialog.current || pendingChoice.current) return false;
    setChoice(replace ? "replace" : "discard");
    return new Promise<boolean>(resolve => { pendingChoice.current = resolve; });
  };
  const finishChoice = (discard: boolean) => {
    discardDialog.current?.close();
    setChoice(undefined);
    pendingChoice.current?.(discard);
    pendingChoice.current = null;
  };
  // The editor stays mounted while the user reads the transcript.
  useImperativeHandle(ref, () => async () => {
    if (await task.settled()) return true;
    return confirmDiscard();
  });
  useEffect(() => window.callme.onTaskDraftCloseFailed?.(id => {
    if (id !== results.sessionId) return;
    void confirmDiscard().then(async discard => {
      if (!discard) return;
      await window.callme.discardTaskDraftFailure(id);
      window.close();
    }).catch(() => setSaveError("Не удалось сохранить черновик на устройстве."));
  }), [results.sessionId]);
  const discardPrompt = <dialog ref={discardDialog} className="task-discard-dialog" aria-labelledby="discard-title" aria-describedby="discard-description"
    onCancel={event => { event.preventDefault(); finishChoice(false); }}>
    <div className="settings-heading"><h2 id="discard-title">{replacing ? t("Заменить текст черновика?") : t("Несохранённые правки задачи")}</h2></div>
    <p id="discard-description">{replacing ? t("Новый выбор заменит описание задачи. Ваши правки в него не попадут.") :
      t("Если продолжить, правки в черновике пропадут. Итоги встречи сохранятся.")}</p>
    <div className="settings-actions">
      <Button onClick={() => finishChoice(false)}>{replacing ? t("Оставить черновик") : t("Остаться")}</Button>
      <Button variant="stop" onClick={() => finishChoice(true)}>{replacing ? t("Заменить текст") : t("Не сохранять")}</Button>
    </div>
  </dialog>;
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
  const focused = useRef<ReviewProps["resultTarget"]>(undefined);
  const [notice, setNotice] = useState("");
  const [transferFailed, setTransferFailed] = useState(false);
  const [folder, setFolder] = useState("");
  useEffect(() => { setNotice(""); setFolder(""); }, [shots.selected, shots.crops, draft?.title, draft?.body]);
  const byId = useMemo(() => new Map(open ? lines.map(line => [line.id, line]) : []), [open, lines]);
  const editingDraft = preview && !!draft && !handoff;
  useLayoutEffect(() => {
    if (!open || !preview) setHandoff(undefined);
    if (!open) return;
    const page = viewport.current;
    if (!page) return;
    if (editingDraft && description.current) {
      const field = description.current;
      const position = editorPosition.current;
      const target = position.page || position.text || position.end ? field : heading.current;
      target?.focus({ preventScroll: true });
      page.scrollTop = position.page;
      field.setSelectionRange(position.start, position.end);
      field.scrollTop = position.text;
      return;
    }
    page.scrollTop = preview ? 0 : selectionTop.current;
    const action = !preview && page.scrollTop ? prepareButton.current : null;
    const target = action && !action.disabled ? action : heading.current;
    target?.focus({ preventScroll: true });
  }, [open, preview, handoff, editingDraft]);
  useLayoutEffect(() => {
    if (!open || !resultTarget || focused.current === resultTarget || resultTarget.sessionId !== results.sessionId) return;
    if (preview || handoff) { setHandoff(undefined); setPreview(false); return; }
    const row = document.getElementById("result-" + resultTarget.itemId);
    if (!row) return;
    focused.current = resultTarget;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "center" });
  }, [open, resultTarget, results, preview, handoff]);
  useEffect(() => {
    onLock(!!(editing || saving || transferring || retrying));
    return () => onLock(false);
  }, [editing, saving, transferring, retrying, onLock]);
  if (!open) return discardPrompt;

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
  const startFromNotes = notesOnly && !draft;
  const selectedNote = includedNote === note.trim() ? includedNote : "";
  const source = JSON.stringify([chosen, selectedNote]);
  const changed = !!draft && draft.source !== source;
  const generating = pending || retrying || summary?.state === "streaming";
  const locked = busy || generating || saving || !!editing || task.status === "loading";
  const attachments = shots.selected;
  const illustrated = attachments.length > 0;
  const withClips = shots.frames.some(frame => frame.clipMs && attachments.includes(frame.id));
  const crops = Object.fromEntries(attachments.filter(id => shots.crops[id]).map(id => [id, shots.crops[id]]));
  const availableFrames = illustrated ? shots.frames.filter(frame => attachments.includes(frame.id)) : shots.frames;
  const markupTarget = availableFrames.filter(frame => !frame.clipMs && !task.unavailable.includes(frame.id)).at(-1);
  const samples = illustrated ? availableFrames : availableFrames.filter((frame, i, list) =>
    i === 0 || i === list.length - 1 || (preview && markupTarget ? frame === markupTarget : i === Math.floor(list.length / 2)));
  const frameList = shots.loadError ? <div className="review-intro">
    <span role="alert">{t("Не удалось загрузить список кадров.")}</span>
    <Button size="compact" onClick={shots.reload}>{t("Повторить")}</Button>
  </div> : shots.frames.length > 0 && <section className="review-frames" aria-label={shots.clips ? t("Кадры и клипы") : t("Кадры встречи")}>
    <div>
      <Button size="compact" variant="quiet" icon="frames" disabled={locked || !!transferring}
        onClick={() => shots.open(samples[0]?.id ?? shots.frames[0].id)}>
        {illustrated ? t("Вложения ({count})", { count: attachments.length }) : shots.clips ?
          t("Кадры и клипы ({count})", { count: shots.frames.length }) : t("Выбрать кадры ({count})", { count: shots.frames.length })}
      </Button>
    </div>
    <div className="review-filmstrip">
      {samples.map(frame => <Button variant="quiet" size="compact" key={frame.id + (task.unavailable.includes(frame.id) ? "-missing" : "")} disabled={locked || !!transferring}
        aria-label={frame.clipMs ? t("Открыть клип {time}", { time: time(frame.atMs) }) : t("Открыть кадр {time}", { time: time(frame.atMs) })} onClick={() => shots.open(frame.id)}>
        <FrameThumbnail sessionId={results.sessionId} frame={frame} crop={shots.crops[frame.id]} /><time>{time(frame.atMs)}</time>
      </Button>)}
    </div>
    {preview && markupTarget && !shots.stillLimit && <Button variant="text" size="compact" disabled={locked || !!transferring}
      onClick={() => shots.open(markupTarget.id, true)}>
      {t("Разметить кадр {time}", { time: time(markupTarget.atMs) })}
    </Button>}
    {preview && shots.stillLimit && <span role="status">{t("Лимит снимков достигнут. Разметка и стоп-кадры недоступны.")}</span>}
    {illustrated && <Button size="compact" variant="quiet" disabled={locked || !!transferring}
      onClick={() => shots.setSelected([])}>{t("Убрать вложения")}</Button>}
  </section>;
  const framePicker = <>
    {task.unavailable.length > 0 && <div className="draft-state">
      <span role="alert">{t("Недоступные вложения: {count}. Восстановите файлы или уберите их из задачи.", { count: task.unavailable.length })}</span>
      <Button size="compact" variant="text" disabled={locked || !!transferring || task.status === "saveFailed"}
        loading={task.checking} onClick={task.recheck}>{t("Повторить")}</Button>
      <Button size="compact" variant="text" disabled={locked || !!transferring || task.checking}
        onClick={() => shots.setSelected(attachments.filter(id => !task.unavailable.includes(id)))}>{t("Убрать недоступные")}</Button>
    </div>}
    {frameList}
  </>;
  const retryHint = t("Помощник заново прочитает расшифровку и добавит новые пункты. Подтверждённые сохранятся.");
  const retry = async () => {
    setRetrying(true);
    setSaveError("");
    try { await onRetry?.(); }
    catch { setSaveError("Не удалось составить итоги."); }
    finally { setRetrying(false); }
  };
  const defaultTitle = taskTitle(project, goal, startedAt, locale, collision);
  const prepare = async (includeNotes = false) => {
    if (locked) return;
    const taskNote = includeNotes ? note.trim() : selectedNote;
    // Confirm before approving new results. Undo cannot recover overwritten edits after restart.
    if (draft && changed) {
      const saved = await task.settled();
      const protectText = !!draft.body.trim() && draft.body !== draft.generatedBody;
      if ((!saved || protectText) && !await confirmDiscard(saved)) {
        setSelected(draft.selection);
        setIncludedNote(draft.note);
        setPreview(true);
        return;
      }
    }
    let reviewed = chosen;
    let revision = results.revision;
    if (needsConfirmation) {
      // One revision for the entire selection. Never confirm changed evidence.
      const ids = new Set(chosen.map(item => item.id));
      setSaving(true);
      setSaveError("");
      try {
        const updated = await onSave({ ...results, items: results.items.map(item =>
          ids.has(item.id) && item.status === "draft" ? { ...item, status: "confirmed" } : item) });
        const confirmed = new Map(updated.items.filter(item => selectable(item) && item.status === "confirmed").map(item => [item.id, item]));
        revision = updated.revision;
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
      if (taskNote) body.push(t("Заметки") + "\n" + taskNote);
      if (includeNotes) {
        if (weeklyReport) window.callme.reviewSelection(results.sessionId);
        setIncludedNote(taskNote);
      }
      editorPosition.current = { page: 0, text: 0, start: 0, end: 0 };
      task.replace(makeDraft(title, body.join("\n\n"), revision, reviewed, taskNote));
    }
    setNotice("");
    setFolder("");
    setPreview(true);
  };
  const title = draft?.title.trim() ?? "";
  const body = draft?.body.trim() ?? "";
  const plainText = title + "\n\n" + body;
  const markdown = "# " + plainText;
  const titleUnavailable = busy || !!transferring || !title || title.length > textLimit;
  const unavailable = titleUnavailable || !body;
  const exportUnavailable = changed || unavailable || markdown.length > textLimit || task.unavailable.length > 0 ||
    (illustrated && availableFrames.length !== attachments.length);
  const transfer = async (target: Transfer) => {
    if (target === "title" ? titleUnavailable : target === "clipboard" ? unavailable : exportUnavailable) return;
    const text = target === "title" ? title : taskDestinations[target].format === "markdown" ? markdown : plainText;
    const reviewedSession = weeklyReport && !changed && target !== "title" && (chosen.length || selectedNote) ? results.sessionId : undefined;
    if (text.length > textLimit) return;
    rememberEditor();
    setTransferFailed(false);
    setTransferring(target);
    setNotice("");
    setFolder("");
    try {
      if (target === "codex") {
        await beforeTransfer();
        if (illustrated) await window.callme.openTaskInCodex(text, locale, results.sessionId, attachments, crops);
        else await window.callme.openTaskInCodex(text, locale);
        setHandoff({ title, body, prompt: codexTaskPrompt(locale, attachments.length) });
      } else if (target === "markdown" && illustrated) {
        const path = await window.callme.saveTaskBundle(text, locale, results.sessionId, attachments, crops);
        if (!path) { setNotice("Сохранение отменено"); return; }
        setFolder(path);
      } else if (target === "markdown") {
        const saved = await window.callme.saveTaskMarkdown(text, reviewedSession);
        if (!saved) { setNotice("Сохранение отменено"); return; }
        setNotice("Файл Markdown сохранён");
      } else {
        await window.callme.copyText(text, reviewedSession);
        setNotice(target === "title" ? "Название скопировано" : changed ? "Черновик скопирован" : "Задача скопирована");
        return;
      }
    } catch {
      setTransferFailed(true);
      setNotice(illustrated && (target === "codex" || target === "markdown") ? "Не удалось передать задачу. Проверьте вложения или скопируйте текст." :
        target === "codex" ? "Не удалось открыть Codex. Проверьте установку или скопируйте задачу." :
        target === "markdown" ? "Не удалось сохранить файл. Попробуйте ещё раз." : "Не удалось скопировать. Попробуйте ещё раз.");
    } finally { setTransferring(undefined); }
  };

  const copyTask = <Button variant={illustrated && !changed ? "quiet" : "primary"} loading={transferring === "clipboard"}
    disabled={unavailable || plainText.length > textLimit} onClick={() => void transfer("clipboard")}>
    {changed ? t("Скопировать черновик") : illustrated ? t("Скопировать текст") : t("Скопировать задачу")}
  </Button>;
  const saveTask = <Button variant={illustrated && !changed ? "primary" : "secondary"} loading={transferring === "markdown"}
    disabled={exportUnavailable} onClick={() => void transfer("markdown")}>
    {illustrated ? t("Сохранить с вложениями") : t("Сохранить задачу")}
  </Button>;
  return <main ref={viewport} className="meeting-review" aria-labelledby="review-heading"
    onScroll={event => {
      if (!preview) selectionTop.current = event.currentTarget.scrollTop;
      else if (editingDraft) editorPosition.current.page = event.currentTarget.scrollTop;
    }}>
    {discardPrompt}
    <div className={"review-sheet" + (preview && !handoff ? " task-sheet" : "")} data-stage={preview || handoff ? "task" : "review"}>
      <header className="review-header">
        <h2 id="review-heading" ref={heading} tabIndex={-1}>{handoff ? t("Черновик для Codex") : preview ? t("Черновик задачи") : t("Итоги встречи")}</h2>
        {completion}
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
        <div className="handoff-end">
          <span role={task.status === "saveFailed" ? "alert" : "status"}>{t("Откройте Codex, проверьте запрос и отправьте его сами.")} {task.status === "saveFailed" ?
            t("Файл task.md готов, но правки не сохранились в LazyCall. Вернитесь к задаче и повторите сохранение.") :
            saved && (task.status === "saved" || task.status === "restored") ? t("Задача сохранена в task.md. LazyCall можно закрыть.") : null}</span>
          <div className="review-actions handoff-actions">
            <Button variant="quiet" icon="back" onClick={() => setHandoff(undefined)}>{t("Вернуться к задаче")}</Button>
            <Button variant="primary" onClick={() => { setHandoff(undefined); setPreview(false); }}>{t("К итогам встречи")}</Button>
          </div>
        </div>
      </> : preview && !draft ? <div className="draft-recovery">
        {task.status === "loading" ? <div role="status">
          <span>{t("Открываем черновик…")}</span>
          <div className="draft-skeleton" aria-hidden="true"><div /><div /></div>
        </div> : <p role="alert">{t("Не удалось открыть сохранённый черновик.")}</p>}
        <div className="review-actions">
          <Button icon="back" variant="quiet" onClick={() => setPreview(false)}>{t("К итогам встречи")}</Button>
          {task.status !== "loading" && <Button onClick={task.retry}>{t("Повторить")}</Button>}
        </div>
      </div> : preview && draft ? <>
        <Field id="task-title" label={t("Название задачи")}>
          <div className="review-title">
            <Input id="task-title" title={t("Чат может выбрать своё название. В Markdown название станет заголовком.")} value={draft.title} disabled={!!transferring} onChange={event => { task.edit({ ...draft, title: event.target.value }); setNotice(""); }} />
            <Button variant="quiet" loading={transferring === "title"} disabled={titleUnavailable} onClick={() => void transfer("title")}>{t("Скопировать название")}</Button>
          </div>
        </Field>
        <Field id="task-description" label={t("Описание задачи")}>
          <TextArea ref={description} id="task-description" rows={6} onBlur={rememberEditor} onScroll={rememberEditor}
             value={draft.body} disabled={!!transferring} onChange={event => { task.edit({ ...draft, body: event.target.value }); setNotice(""); }} />
        </Field>
        {plainText.length > textLimit ? <p role="alert">{t("Сократите текст до 100 000 символов вместе с названием.")}</p> :
          markdown.length > textLimit && <p role="alert">{t("Для Markdown оставьте два символа перед названием.")}</p>}
        {framePicker}
        {changed ? <p role="alert" id="task-codex-help">{t("Черновик может не совпадать с итогами. Можно скопировать его текст. Для экспорта или передачи в Codex проверьте выбор и подготовьте задачу заново.")}</p> :
        <p className="review-destination" id="task-codex-help">
          {withClips ?
            t("Клипы сохраняются в папку с задачей. Чтобы открыть задачу в Codex, уберите клипы.") : illustrated ?
            t("В папку задачи и в черновик Codex попадут task.md и выбранные JPEG. В буфер обмена попадёт только текст.") :
            t("В текущий чат вставьте копию задачи. «Открыть в Codex» подготовит новый черновик с task.md в отдельной папке.")}</p>}
        <div className="task-meta">
          <div className="draft-state">
            <span role={task.status === "saveFailed" ? "alert" : "status"}>{task.status === "saveFailed" ? t("Не удалось сохранить черновик на устройстве.") :
              task.status === "saving" ? t("Сохраняем…") :
              task.status === "saved" || task.status === "restored" ?
                illustrated ? t("Текст и выбор вложений сохранены в этой встрече.") : t("Текст сохранён в этой встрече.") :
                t("Правки текста сохраняются в этой встрече.")}</span>
            {task.status === "saveFailed" && <Button variant="text" size="compact" disabled={!!transferring} onClick={task.retry}>{t("Повторить")}</Button>}
            {task.revert && <Button variant="text" size="compact" disabled={!!transferring} onClick={task.revert}>{t("Отменить правки")}</Button>}
          </div>
          {projectId && <ProjectChat key={projectId} projectId={projectId} />}
        </div>
        <div className="review-actions review-transfer">
          <p role={transferFailed && notice ? "alert" : "status"}>{folder ? t("Задача и вложения сохранены в папке {path}", { path: folder }) : notice && t(notice)}</p>
          <Button variant="quiet" icon="back" disabled={!!transferring} onClick={() => setPreview(false)}>{t("К выбору пунктов")}</Button>
          <div className="task-options">
            {illustrated && !changed ? copyTask : saveTask}
            {!withClips && <Button aria-describedby="task-codex-help" loading={transferring === "codex"} disabled={exportUnavailable} onClick={() => void transfer("codex")}>{t("Открыть в Codex")}</Button>}
            {illustrated && !changed ? saveTask : copyTask}
          </div>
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
          {onRetry && (summary?.state === "done" && !results.transcriptStale ?
            <IconButton icon="refresh" size="small" disabled={locked} onClick={retry}
              aria-label={t("Пересобрать итоги по расшифровке")} title={retryHint} /> :
            <Button variant="quiet" icon="refresh" size="compact" disabled={locked} onClick={retry} title={retryHint}>
              {summary?.state === "error" ? t("Повторить запрос") : summary || results.transcriptStale ? t("Пересобрать итоги по расшифровке") : t("Составить итоги")}</Button>)}
        </div>}
        {summary?.state === "done" && !results.transcriptStale && <ReviewSummary text={summary.text} expanded={summaryExpanded} setExpanded={setSummaryExpanded} />}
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
            return <div key={item.id} id={"result-" + item.id} tabIndex={-1} aria-labelledby={"review-text-" + item.id} className="review-row">
              <Checkbox id={"review-" + item.id} disabled={locked || !selectable(item)} checked={checked}
                onChange={event => select(event.target.checked ? [...chosen, item] : chosen.filter(other => other.id !== item.id))}>
                <span>{labels[item.type]}{(item.status !== "confirmed" || item.evidenceStale) && <em>{item.status === "rejected" ? t("Отклонено") : item.evidenceStale ? t("Проверьте исправленную реплику") : t("Черновик")}</em>}</span>
                <strong id={"review-text-" + item.id}>{item.text}</strong>
                {item.evidenceStale && <span className="review-stale">{t("Чтобы включить этот пункт, проверьте исправленную реплику через «Изменить».")}</span>}
                {resultDetails(item) && <span>{resultDetails(item)}</span>}
              </Checkbox>
              <ResultEvidence quotes={item.evidenceIds.flatMap(id => byId.get(id) ?? [])} missing={!!item.evidenceIds.length} time={time}
                disclosure={{ expanded: expandedSources.has(item.id), toggle: () => toggleSource(item.id) }}>
                <IconButton size="small" icon="edit" aria-label={t("Изменить")} title={t("Изменить")}
                  aria-describedby={"review-text-" + item.id} disabled={locked} onClick={() => setEditing(item.id)} />
              </ResultEvidence>
            </div>;
          })}</div>}
        </>}
        {note.trim() && <div className="review-note">
          {startFromNotes ? <strong>{t("Заметки")}</strong> : <Checkbox checked={!!selectedNote} disabled={locked} onChange={event => {
            if (weeklyReport && event.target.checked) window.callme.reviewSelection(results.sessionId);
            setIncludedNote(event.target.checked ? note.trim() : "");
          }}>{t("Включить заметки в задачу")}</Checkbox>}
          <p>{note}</p>
        </div>}
        {saveError && <p role="alert">{t(saveError)}</p>}
        {(task.status === "loadFailed" || task.status === "saveFailed") && <div className="draft-state" role="alert">
          {task.status === "loadFailed" ? t("Не удалось открыть сохранённый черновик.") : t("Не удалось сохранить черновик на устройстве.")}
          <Button size="compact" variant="text" onClick={task.retry}>{t("Повторить")}</Button>
        </div>}
        {draft && changed && <div className="draft-state">
          <Button variant="text" size="compact" disabled={locked} onClick={() => setPreview(true)}>{t("Посмотреть прежний черновик")}</Button>
        </div>}
        {!generating && !editing && <div className="review-actions review-next">
          <div>
            {items.length > 0 && <strong>{t("Выбрано пунктов: {count}", { count: chosen.length })}</strong>}
            {needsConfirmation && project && <p>{t("Подтверждённые решения и задачи войдут в контекст проекта.")}</p>}
            {changed && <p role="status">{t("Новый выбор заменит текст черновика.")}</p>}
          </div>
          <CodexHandoff projectId={projectId} saved={saved} onLock={onLock} sessionId={results.sessionId} disabled={locked || collision === undefined} defaultTitle={defaultTitle} beforeTransfer={beforeTransfer} />
          {startFromNotes && <Button variant="quiet" disabled={locked || task.status === "loadFailed" || collision === undefined}
            onClick={() => void prepare()}>{t("Написать задачу вручную")}</Button>}
          <Button ref={prepareButton} variant="primary" loading={saving || task.status === "loading" || (!draft && collision === undefined)} disabled={locked || task.status === "loadFailed"} onClick={() => void prepare(startFromNotes)}>{needsConfirmation ? t("Подтвердить и подготовить задачу") : draft && !changed ? t("Открыть черновик") : notesOnly && (startFromNotes || selectedNote) ? t("Создать из заметок") : chosen.length || selectedNote ? t("Подготовить задачу") : t("Написать задачу вручную")}</Button>
        </div>}
      </>}
    </div>
  </main>;
}

function ReviewSummary({ text, expanded, setExpanded }: { text: string; expanded: boolean; setExpanded: (expanded: boolean) => void }) {
  const { t } = useI18n();
  const long = text.length > 240 || text.split("\n").length > 3;
  return <section className="review-summary" aria-label={t("Краткий итог")}>
    {long && <Button size="compact" variant="quiet" aria-expanded={expanded} aria-controls="summary-content" onClick={() => setExpanded(!expanded)}>
      {t("Краткий итог")}<Icon name="chevron" />
    </Button>}
    <div id="summary-content" hidden={long && !expanded}><MessageText text={text} /></div>
  </section>;
}
