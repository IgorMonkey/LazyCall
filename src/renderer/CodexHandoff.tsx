import { useEffect, useRef, useState } from "react";
import { codexThreadId } from "../codex-thread";
import type { CodexIntegration, CodexMeetingDraft, CodexMeetingRequest } from "../shared";
import { Button, Field, IconButton, Input } from "./ui";
import "./codex-handoff.css";
import { useI18n } from "./i18n";

export function CodexConnection() {
  const { t } = useI18n();
  const [status, setStatus] = useState<CodexIntegration | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let mounted = true;
    void window.callme.codexIntegration().then(value => { if (mounted) setStatus(value); })
      .catch(() => { if (mounted) setMessage("Не удалось проверить подключение."); })
      .finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; };
  }, []);
  const change = async (action: "prepare" | "enable" | "disable") => {
    setBusy(true); setMessage("");
    try {
      const updated = await (action === "prepare" ? window.callme.prepareCodexIntegration()
        : action === "enable" ? window.callme.connectCodexIntegration() : window.callme.disconnectCodexIntegration());
      setStatus(updated);
      if (action === "prepare") setMessage("Проверьте, открылся ли плагин в Codex. Завершите установку там. LazyCall не может проверить её статус.");
    } catch {
      setMessage(action === "prepare" ? "Не удалось открыть плагин. Проверьте установку приложения Codex и повторите попытку." : "Не удалось изменить доступ. Повторите попытку.");
    } finally { setBusy(false); }
  };
  return <section className="codex-connection">
    <h3>{t("Плагин LazyCall для Codex")}</h3>
    <p className="settings-help">{t("Для передачи одной встречи плагин не нужен. Если разрешить чтение, плагину будут доступны все сохранённые встречи и материалы проектов.")}</p>
    <div className="codex-connection-actions">
      <Button size="compact" disabled={busy} onClick={() => void change("prepare")}>{t("Открыть плагин в Codex")}</Button>
      {status?.enabled ? <Button size="compact" disabled={busy} onClick={() => void change("disable")}>{t("Отключить доступ")}</Button>
        : status?.prepared && <Button size="compact" disabled={busy} onClick={() => void change("enable")}>{t("Разрешить чтение")}</Button>}
    </div>
    <div className="settings-help" role="status">
      {status && <p>{t(status.enabled ? "LazyCall разрешает плагину читать данные." : "Чтение отключено. Разрешите его после установки плагина в Codex.")}</p>}
      {message && <p>{t(message)}</p>}
    </div>
  </section>;
}

function projectThread(projectId?: string) {
  try { return projectId ? codexThreadId(localStorage.getItem("lazycall.codex.thread." + projectId)) : undefined; }
  catch { return undefined; }
}

export function ProjectChat({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  const [thread, setThread] = useState(() => projectThread(projectId));
  const [value, setValue] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const save = (id?: string) => {
    try {
      const key = "lazycall.codex.thread." + projectId;
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
      setThread(id); setEditing(false); setError(""); setValue("");
    } catch { setError("Не удалось сохранить настройку чата."); }
  };
  const id = codexThreadId(value);
  return <div className="project-chat">
    {thread ? <>
      <Button size="compact" title={"codex://threads/" + thread} onClick={() => {
        setError("");
        void window.callme.openCodexThread(thread).catch(() => setError("Не удалось открыть чат. Выберите его в Codex вручную."));
      }}>{t("Открыть чат проекта")}</Button>
      <Button size="compact" variant="quiet" onClick={() => save()}>{t("Отвязать чат")}</Button>
    </> : editing ? <>
      <Input autoFocus aria-label={t("Ссылка или ID чата Codex")} placeholder="codex://threads/…" value={value}
        onChange={event => setValue(event.target.value)} />
      <Button size="compact" disabled={!id} onClick={() => save(id)}>{t("Привязать")}</Button>
      <Button size="compact" variant="quiet" onClick={() => { setEditing(false); setError(""); }}>{t("Отменить")}</Button>
      <p>{t("Вставьте ссылку codex://threads/… или ID чата. Привязка сохранится для этого проекта на этом компьютере.")}</p>
    </> : <Button size="compact" variant="quiet" onClick={() => setEditing(true)}>{t("Привязать чат проекта")}</Button>}
    {error && <p className="settings-error" role="alert">{t(error)}</p>}
  </div>;
}

interface CodexHandoffProps {
  projectId?: string;
  saved: boolean;
  onLock: (locked: boolean) => void;
  sessionId: string;
  defaultTitle: string;
  disabled: boolean;
  beforeTransfer: () => Promise<void>;
}

export function CodexHandoff({ sessionId, projectId, defaultTitle, disabled, beforeTransfer, saved, onLock }: CodexHandoffProps) {
  const { t, locale } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [destination, setDestination] = useState<CodexMeetingRequest["destination"]>("new");
  const [title, setTitle] = useState("");
  const [draft, setDraft] = useState<CodexMeetingDraft>();
  const [action, setAction] = useState<"transfer" | "copy">();
  const busy = !!action;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const existing = destination === "existing";
  const open = () => {
    setError(""); setNotice(""); setDraft(undefined); setDestination(projectThread(projectId) ? "existing" : "new");
    setTitle(defaultTitle.slice(0, 240));
    dialog.current?.showModal();
  };
  const transfer = async () => {
    onLock(true);
    setAction("transfer"); setError(""); setNotice("");
    try {
      try { await beforeTransfer(); }
      catch { setError("Не удалось сохранить заметки. Повторите попытку."); return; }
      setDraft(await window.callme.continueInCodex({ sessionId, destination, title: (existing ? defaultTitle : title).trim().slice(0, 240), locale }));
    } catch {
      setError(existing ? "Не удалось подготовить и скопировать запрос. Повторите попытку."
        : "Не удалось открыть черновик. Проверьте установку Codex или выберите существующий чат.");
    } finally { setAction(undefined); onLock(false); }
  };
  const copy = async (value: string, success: string) => {
    setAction("copy"); setError(""); setNotice("");
    try { await window.callme.copyText(value); setNotice(success); }
    catch { setError("Не удалось скопировать. Попробуйте ещё раз."); }
    finally { setAction(undefined); }
  };
  return <>
    <Button disabled={disabled} onClick={open} title={disabled ? t("Дождитесь ответа или остановите его") : t("Продолжить работу с записью")}>{t("Все материалы в Codex")}</Button>
    <dialog ref={dialog} className="codex-handoff-dialog" aria-labelledby="codex-handoff-title" onCancel={event => { if (busy) event.preventDefault(); }}>
      <div className="settings-heading">
        <h2 id="codex-handoff-title">{t(draft ? (existing ? "Запрос скопирован" : "Черновик для Codex") : "Все материалы встречи")}</h2>
        <IconButton icon="close" disabled={busy} aria-label={t("Закрыть передачу в Codex")} onClick={() => dialog.current?.close()} />
      </div>
      <div className="codex-handoff-body">
        {draft ? <>
          <p role="status">{t(existing ? "Вставьте запрос в нужный чат проекта в Codex. Проверьте его и отправьте сами." : "Проверьте черновик в Codex. Сообщение не отправлено.")}</p>
          <div className="codex-handoff-files">
            <strong>meeting.md {t("и")} context.md</strong>
            <p>{draft.directory}</p>
          </div>
          <p>{saved && t("Встреча сохранена в LazyCall.")} {t("Окно можно закрыть. Копии файлов останутся в этой папке.")}</p>
        </> : <>
          <div className="codex-destination" role="group" aria-label={t("Куда передать материалы")}>
            {(["new", "existing"] as const).map(value => <Button key={value} size="compact" variant="quiet" aria-pressed={destination === value} disabled={busy}
              onClick={() => { setDestination(value); setError(""); setNotice(""); }}>{t(value === "new" ? "Новый чат" : "Существующий чат")}</Button>)}
          </div>
          <p>{t("В отдельной папке сохранятся расшифровка, заметки, итоги, переписка с помощником и выбранные материалы проекта.")} {t("В неё попадут и те пункты, которые вы не отметили для задачи.")}</p>
          {existing ? <p>{t("Скопируем запрос с путём к папке. Вы сами выберете чат в Codex. LazyCall не читает историю чатов.")}</p> : <>
            <Field id="codex-meeting-name" label={t("Название для чата")}>
              <Input id="codex-meeting-name" maxLength={240} value={title} aria-describedby="codex-meeting-name-help" disabled={busy} onChange={event => { setTitle(event.target.value); setNotice(""); }} />
            </Field>
            <p id="codex-meeting-name-help">{t("Название войдёт в путь к папке. Codex может назвать чат иначе. Чтобы переименовать его вручную, скопируйте название.")}</p>
          </>}
        </>}
        {projectId && (existing || draft) && <ProjectChat key={projectId} projectId={projectId} />}
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
      </div>
      <div className="codex-handoff-actions">
        {!existing && <Button variant="quiet" disabled={busy || !title.trim()} onClick={() => void copy(title.trim(), "Название скопировано")}><span aria-live="polite">{t(notice || "Скопировать название")}</span></Button>}
        {draft ? <>
          {existing && <Button variant="quiet" disabled={busy} onClick={() => void copy(draft.prompt, "Запрос скопирован")}><span aria-live="polite">{t(notice || "Скопировать ещё раз")}</span></Button>}
          <Button variant="primary" disabled={busy} onClick={() => dialog.current?.close()}>{t("Готово")}</Button>
        </> : <Button variant="primary" disabled={disabled || busy || (!existing && !title.trim())} loading={action === "transfer"} onClick={() => void transfer()}>{t(existing ? "Скопировать запрос" : "Открыть новый чат")}</Button>}
      </div>
    </dialog>
  </>;
}
