import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { AgentStatus, MeetingResults, ResultItem, TranscriptLine } from "../shared";
import { Button, Checkbox, Field, IconButton, Input, Select, TextArea } from "./ui";
import { MessageText } from "./MessageText";
import { useI18n } from "./i18n";
import "./results.css";

export const freshItem = (type: ResultItem["type"]): ResultItem => ({ id: crypto.randomUUID(), type, text: "", evidenceIds: [], status: "draft", author: "user", assignee: "", dueDate: "" });

export function setResultStatus(value: MeetingResults, id: string, status: ResultItem["status"]): MeetingResults {
  return { ...value, items: value.items.map(item => item.id === id ? { ...item, status, evidenceStale: false } : item) };
}

const groups = [
  { type: "decision", title: "Решения", label: "Решение", add: "Решение" },
  { type: "task", title: "Задачи", label: "Задача", add: "Задачу" },
  { type: "question", title: "Открытые вопросы", label: "Открытый вопрос", add: "Вопрос" }
] as const;
const statuses = { draft: "Черновик", confirmed: "Подтверждено", rejected: "Отклонено" };
type SaveResults = (value: MeetingResults) => Promise<MeetingResults>;

function time(ms: number) {
  return [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60].map(value => String(value).padStart(2, "0")).join(":");
}

interface EditorProps {
  item?: ResultItem;
  initialType?: ResultItem["type"];
  results: MeetingResults;
  lines: TranscriptLine[];
  onSave: SaveResults;
  onClose: () => void;
}

export function ResultEditor({ item, initialType = "decision", results, lines, onSave, onClose }: EditorProps) {
  const { t } = useI18n();
  const id = useId();
  const [original] = useState(item);
  const [draft, setDraft] = useState<ResultItem>(() => item
    ? item.evidenceStale && item.status === "confirmed" ? { ...item, status: "draft" } : item
    : { ...freshItem(initialType), status: "confirmed" });
  const [sources, setSources] = useState(!!item?.evidenceStale);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const empty = error === "Добавьте текст пункта.";
  const update = (patch: Partial<ResultItem>) => {
    setError("");
    setDraft(current => ({ ...current, ...patch }));
  };
  const save = async () => {
    if (saving) return;
    if (!draft.text.trim()) {
      setError("Добавьте текст пункта.");
      document.getElementById(id + "-text")?.focus();
      return;
    }
    // Merge unrelated changes from the latest results, but never overwrite an
    // edited item or restore an item that disappeared during regeneration.
    const current = results.items.find(entry => entry.id === draft.id);
    if (JSON.stringify(current) !== JSON.stringify(original)) {
      setError("Этот пункт изменился. Скопируйте свой текст и откройте пункт заново.");
      return;
    }
    if (!original && results.items.length >= 150) {
      setError("В итогах уже 150 пунктов. Измените существующий пункт.");
      return;
    }
    const saved = { ...draft, text: draft.text.trim(), evidenceStale: false };
    if (saved.type !== "task" && saved.type !== original?.type) {
      saved.assignee = "";
      saved.dueDate = "";
    }
    const items = original ? results.items.map(entry => entry.id === saved.id ? saved : entry) : [...results.items, saved];
    setError("");
    setSaving(true);
    try { await onSave({ ...results, items }); }
    catch {
      setSaving(false);
      setError("Не удалось сохранить итоги.");
      return;
    }
    onClose();
  };

  return <div className="result-editor" aria-busy={saving}>
    {original?.evidenceStale && <p className="results-stale-notice">{t("Реплика-основание исправлена. Проверьте пункт перед повторным подтверждением.")}</p>}
    <div className="result-meta">
      <Field id={id + "-type"} label={t("Тип пункта")}>
        <Select id={id + "-type"} value={draft.type} disabled={saving} onChange={event => update({ type: event.target.value as ResultItem["type"] })}>
          {groups.map(group => <option key={group.type} value={group.type}>{t(group.label)}</option>)}
        </Select>
      </Field>
      <Field id={id + "-status"} label={t("Статус пункта")}>
        <Select id={id + "-status"} value={draft.status} disabled={saving} onChange={event => update({ status: event.target.value as ResultItem["status"] })}>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </Select>
      </Field>
    </div>
    <Field id={id + "-text"} label={t("Текст итога")}>
      <TextArea autoFocus id={id + "-text"} rows={2} maxLength={4000} value={draft.text} disabled={saving}
        aria-invalid={empty || undefined} aria-describedby={empty ? id + "-error" : undefined}
        onChange={event => update({ text: event.target.value })} placeholder={t("Сформулируйте пункт")} />
    </Field>
    {empty && <p id={id + "-error"} role="alert">{t(error)}</p>}
    {draft.type === "task" && <div className="result-meta">
      <Field id={id + "-owner"} label={t("Исполнитель")}>
        <Input id={id + "-owner"} maxLength={200} value={draft.assignee} disabled={saving} placeholder={t("Не указан")} onChange={event => update({ assignee: event.target.value })} />
      </Field>
      <Field id={id + "-due"} label={t("Срок")}>
        <Input id={id + "-due"} maxLength={200} value={draft.dueDate} disabled={saving} placeholder={t("Не указан")} onChange={event => update({ dueDate: event.target.value })} />
      </Field>
    </div>}
    {lines.length > 0 && <div className="result-sources">
      <Button size="compact" variant="quiet" icon="chevron" aria-expanded={sources} disabled={saving} onClick={() => setSources(!sources)}>
        {t("Реплики-основания")}{draft.evidenceIds.length ? " (" + draft.evidenceIds.length + ")" : ""}
      </Button>
      {sources && <fieldset className="result-evidence" aria-label={t("Реплики-основания")} disabled={saving}>
        {draft.evidenceIds.length >= 30 && <p role="status">{t("Можно выбрать до 30 реплик.")}</p>}
        {lines.map(line => {
          const checked = draft.evidenceIds.includes(line.id);
          return <Checkbox key={line.id} checked={checked} disabled={!checked && draft.evidenceIds.length >= 30}
            onChange={() => update({ evidenceIds: checked ? draft.evidenceIds.filter(source => source !== line.id) : [...draft.evidenceIds, line.id] })}>
            {time(line.startMs)} {line.source === "self" ? t("Вы") : t("Собеседники")} — {line.text}
          </Checkbox>;
        })}
      </fieldset>}
    </div>}
    {error && !empty && <p role="alert">{t(error)}</p>}
    <div className="result-controls">
      <Button size="compact" variant="quiet" disabled={saving} onClick={onClose}>{t("Отменить")}</Button>
      <Button size="compact" variant="primary" loading={saving} onClick={() => void save()}>{t("Сохранить")}</Button>
    </div>
  </div>;
}

interface ResultsProps {
  value: MeetingResults;
  lines: TranscriptLine[];
  summaryText: string;
  generating: boolean;
  canGenerate: boolean;
  hasProject: boolean;
  phase: string;
  agent: AgentStatus;
  busy: boolean;
  onGenerate: () => Promise<void>;
  onCancel: () => Promise<void>;
  onSave: SaveResults;
  onJump: (lineId: string) => void;
  openSignal: number;
}

export function Results({ value, lines, summaryText, generating, canGenerate, hasProject, phase, agent, busy, onGenerate, onCancel, onSave, onJump, openSignal }: ResultsProps) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const lastOpenSignal = useRef(openSignal);
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ item?: ResultItem; type?: ResultItem["type"] }>();
  const [manualOpen, setManualOpen] = useState(false);
  const byId = useMemo(() => new Map(visible ? lines.map(line => [line.id, line]) : []), [visible, lines]);

  useEffect(() => {
    if (lastOpenSignal.current === openSignal) return;
    lastOpenSignal.current = openSignal;
    if (!openSignal || dialog.current?.open) return;
    setError("");
    setManualOpen(false);
    setVisible(true);
    dialog.current?.showModal();
  }, [openSignal]);
  const edit = (next: NonNullable<typeof editing>) => {
    setError("");
    setManualOpen(false);
    setEditing(next);
  };
  const finishEdit = () => {
    setEditing(undefined);
    setError("");
    requestAnimationFrame(() => {
      const target = document.getElementById("edit-result-" + editing?.item?.id) ?? dialog.current?.querySelector<HTMLButtonElement>(".results-manual button");
      target?.focus({ preventScroll: true });
    });
  };
  const changeStatus = async (item: ResultItem, status: ResultItem["status"]) => {
    setSaving(true);
    setError("");
    try { await onSave(setResultStatus(value, item.id, status)); }
    catch { setError("Не удалось сохранить итоги."); }
    finally { setSaving(false); }
  };
  const close = () => {
    if (saving || editing) { setError("Сохраните или отмените изменения перед закрытием."); return; }
    dialog.current?.close();
  };
  const connect = async () => {
    if (agent.api) {
      close();
      window.dispatchEvent(new CustomEvent("callme:open-settings", { detail: { tab: "assistant" } }));
      return;
    }
    setConnecting(true);
    setError("");
    try { const status = await window.callme.agentConnect(); if (status.state === "login") await window.callme.agentLogin(); }
    catch { setError("Не удалось подключить помощника."); }
    finally { setConnecting(false); }
  };
  const request = async () => {
    setRequesting(true);
    setError("");
    try { await (generating ? onCancel() : onGenerate()); }
    catch { setError(generating ? "Не удалось остановить составление итогов." : "Не удалось составить итоги. Попробуйте ещё раз."); }
    finally { setRequesting(false); }
  };
  const hasTranscript = lines.length > 0;
  const empty = !hasTranscript && !value.items.length && !summaryText;
  const interim = phase === "live" || phase === "paused";
  const blocked = saving || !!editing || requesting || generating;
  const assistantDrafts = value.items.some(item => item.author === "assistant" && item.status === "draft");
  const refreshSummary = !!summaryText || !!value.transcriptStale;
  const emptyTitle = interim ? t("Речь ещё не распознана.") : t("Пока нет расшифровки.");
  const emptyDetail = phase === "paused" ? t("Возобновите запись в основном окне, чтобы распознать речь.") : phase === "live" ? t("Реплики появятся по ходу разговора. После этого можно составить итог.") : t("Пока можно добавить пункт вручную.");

  return <dialog ref={dialog} className="results-dialog" aria-labelledby="results-title" onClose={() => setVisible(false)}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="settings-heading">
      <div><h2 id="results-title">{t("Итоги встречи")}</h2>
        {hasProject && !agent.api && <p className="results-help">{t("В следующих встречах помощник учтёт подтверждённые решения и невыполненные задачи.")}</p>}
      </div>
      <IconButton icon="close" disabled={saving} onClick={close} aria-label={t("Закрыть итоги")} />
    </div>
    {visible && <div className="results-body" aria-busy={saving || connecting || requesting}
      onInputCapture={() => { if (editing && error) setError(""); }}
      onClickCapture={() => { if (editing && error) setError(""); }}>
      {value.transcriptStale && <p className="results-stale-notice" role="status">{t("Расшифровка исправлена: прежние итоги устарели. Обновите краткий итог и проверьте отмеченные пункты.")}</p>}
      {empty && !editing && <section className="results-empty" aria-label={emptyTitle}>
        <p><strong>{emptyTitle}</strong></p><p>{emptyDetail}</p>
      </section>}
      {hasTranscript && !editing && <div className="results-actions">
        {generating ? <>
          <Button size="compact" icon="stop" loading={requesting} onClick={() => void request()}>{t("stop")}</Button>
          <span className="secondary-label activity-label" role="status">{t("Составляем итоги…")}</span>
        </> : agent.state !== "ready" ? <>
          <Button size="compact" variant="primary" loading={connecting} disabled={saving} onClick={() => void connect()}>{t(agent.api ? "Настроить API" : "signInChatGPT")}</Button>
          <p className="results-help">{t("Подключите помощника, чтобы составить итоги автоматически. Пункты можно добавить и вручную.")}</p>
        </> : busy ? <span className="secondary-label" role="status">{t("Помощник занят. Подождите завершения текущей задачи.")}</span> : canGenerate && <>
          <Button size="compact" variant={refreshSummary ? "quiet" : "primary"} loading={requesting} disabled={saving} onClick={() => void request()}
            icon={refreshSummary ? "refresh" : undefined}
            title={refreshSummary ? t("Помощник заново прочитает расшифровку и добавит новые пункты. Подтверждённые сохранятся.") : undefined}>
            {refreshSummary ? t("Пересобрать итоги по расшифровке") : interim ? t("Подвести промежуточный итог") : t("Составить итоги")}
          </Button>
          {interim && !summaryText && <p className="results-help">{t("Будет использована уже распознанная часть записи.")}</p>}
        </>}
      </div>}
      {summaryText && <section className="results-summary" aria-label={t("Краткий итог")}><MessageText text={summaryText} /></section>}
      {assistantDrafts && <p className="results-help">{t("Черновики помощника требуют проверки перед подтверждением.")}</p>}
      {groups.map(group => {
        const items = value.items.filter(item => item.type === group.type);
        if (!items.length) return null;
        return <section className="results-group" key={group.type}>
          <div className="materials-section-heading"><h3>{t(group.title)}</h3></div>
          {items.map(item => {
            if (editing?.item?.id === item.id) return <ResultEditor key={item.id} item={item} results={value} lines={lines} onSave={onSave} onClose={finishEdit} />;
            const refs = item.evidenceIds.flatMap(id => byId.get(id) ?? []);
            return <article key={item.id} className="result-item" data-status={item.status}>
              <div className="result-item-top">
                <span className="result-status">{t(statuses[item.status])}</span>
                {refs.length ? <span className="result-source-buttons">{refs.map(line =>
                  <Button key={line.id} size="compact" variant="text" disabled={blocked} title={line.text}
                    onClick={() => { close(); onJump(line.id); }}>{time(line.startMs)}</Button>)}</span>
                  : <span className="result-unsourced">{t("Без привязки к реплике")}</span>}
              </div>
              {item.evidenceStale && <p className="results-stale-notice">{t("Реплика-основание исправлена. Проверьте пункт перед повторным подтверждением.")}</p>}
              <p className="result-text">{item.text || t("Без текста")}</p>
              {(item.assignee || item.dueDate) && <dl className="result-facts">
                {item.assignee && <div><dt>{t("Исполнитель")}</dt><dd>{item.assignee}</dd></div>}
                {item.dueDate && <div><dt>{t("Срок")}</dt><dd>{item.dueDate}</dd></div>}
              </dl>}
              <div className="result-controls">
                <Button id={"edit-result-" + item.id} size="compact" variant="quiet" disabled={blocked} onClick={() => edit({ item })}>{t("Изменить")}</Button>
                {(item.status !== "confirmed" || item.evidenceStale) && <Button size="compact" disabled={blocked} onClick={() => void changeStatus(item, "confirmed")}>{t("Подтвердить")}</Button>}
                {item.status !== "rejected" && <Button size="compact" variant="quiet" disabled={blocked} onClick={() => void changeStatus(item, "rejected")}>{t("Отклонить")}</Button>}
              </div>
            </article>;
          })}
        </section>;
      })}
      {editing && !value.items.some(item => item.id === editing.item?.id) &&
        <ResultEditor item={editing.item} results={value} lines={lines} initialType={editing.type} onSave={onSave} onClose={finishEdit} />}
      {!editing && <div className="results-manual">
        {!empty &&
          <Button size="compact" variant="quiet" aria-expanded={manualOpen} disabled={blocked} onClick={() => setManualOpen(!manualOpen)}>{t("Добавить пункт вручную")}</Button>}
        {(empty || manualOpen) && <span className="results-manual-types">{groups.map(group =>
          <Button key={group.type} size="compact" disabled={blocked} onClick={() => edit({ type: group.type })}>{t(empty ? group.label : group.add)}</Button>)}</span>}
      </div>}
    </div>}
    {(!editing || error) && <div className="settings-actions">
      {error && <p className="settings-error" role="alert">{t(error)}</p>}
      {!editing && <Button variant={empty ? "primary" : "secondary"} disabled={saving} onClick={close}>{empty ? t(interim ? "Вернуться к записи" : "К встрече") : t("Готово")}</Button>}
    </div>}
  </dialog>;
}
