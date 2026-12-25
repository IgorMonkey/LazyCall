import { useLayoutEffect, useRef, useState } from "react";
import type { MeetingSummary } from "../shared";
import { filterMeetings } from "./meeting-filter";
import { Button, Checkbox, IconButton, Input } from "./ui";
import { useI18n } from "./i18n";

export function Meetings({ disabled, onOpen, projectId, currentId, onHistoryChange }: {
  disabled: boolean; onOpen: (id: string, review: boolean) => Promise<void>; projectId?: string;
  currentId: string; onHistoryChange: () => void;
}) {
  const { locale, t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState("");
  const [error, setError] = useState("");
  const [allProjects, setAllProjects] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [target, setTarget] = useState<MeetingSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [listFailed, setListFailed] = useState(false);
  const request = useRef(0);
  const returnTo = useRef("");
  useLayoutEffect(() => {
    if (target) dialog.current?.querySelector<HTMLButtonElement>(".meeting-cancel")?.focus();
    else if (returnTo.current) {
      (document.getElementById(returnTo.current) ?? document.getElementById("meetings-search"))?.focus();
      returnTo.current = "";
    }
  }, [target]);
  const refresh = async () => {
    const attempt = ++request.current;
    setLoading(true); setListFailed(false);
    try {
      const next = await window.callme.listMeetings();
      if (attempt === request.current) setMeetings(next);
    } catch { if (attempt === request.current) setListFailed(true); }
    finally { if (attempt === request.current) setLoading(false); }
  };
  const open = () => {
    setSearchQuery(""); // A reopened dialog starts with an empty text query; the project scope is preserved.
    dialog.current?.showModal(); setNotice(""); setError(""); setTarget(null);
    void refresh();
  };
  const remove = async () => {
    if (!target || deleting) return;
    setDeleting(true);
    try {
      const result = await window.callme.deleteMeeting(target.id);
      if (result === "deleted") setNotice("deleteMeetingDone");
      else setError(result === "busy" ? "deleteMeetingBusy" : result === "partial" ? "deleteMeetingPartial" : "deleteMeetingFailed");
    } catch { setError("deleteMeetingUnknown"); }
    finally {
      onHistoryChange();
      returnTo.current = "meetings-search";
      setDeleting(false); setTarget(null);
      void refresh();
    }
  };
  const choose = async (id: string, review = false) => {
    setOpening(id); setError(""); setNotice("");
    try { await onOpen(id, review); dialog.current?.close(); }
    catch { setError("Не удалось открыть встречу. Попробуйте ещё раз."); }
    finally { setOpening(""); }
  };
  return <>
    <Button className="header-meetings-trigger" variant="quiet" icon="history" disabled={disabled} onClick={() => void open()} aria-label={t("Встречи")} aria-haspopup="dialog" title={disabled ? t("Завершите текущую встречу, чтобы открыть другую") : undefined}><span className="header-action-label">{t("Встречи")}</span></Button>
    <dialog ref={dialog} className="meetings-dialog" aria-labelledby="meetings-title" onCancel={event => {
      if (opening || target) event.preventDefault();
      if (target && !deleting) setTarget(null);
    }}>
      <div className="settings-heading"><h2 id="meetings-title">{t(target ? "deleteMeetingTitle" : "Сохранённые встречи")}</h2>
        <IconButton icon="close" disabled={!!opening || deleting} onClick={() => target ? setTarget(null) : dialog.current?.close()} aria-label={t(target ? "Отменить" : "Закрыть список встреч")} />
      </div>
      {target ? <div className="meetings-list meeting-removal" aria-busy={deleting}>
        <div id="removal-source"><strong>{target.title}</strong><small>{target.projectName || t("Без проекта")} — {new Date(target.startedAt).toLocaleString(locale)}</small></div>
        <p id="removal-scope">{t("deleteMeetingScope")}</p>
        <p className="materials-help">{t("deleteMeetingCopies")}</p>
        <div className="meeting-removal-actions">
          <Button className="meeting-cancel" disabled={deleting} aria-describedby="removal-source removal-scope" onClick={() => setTarget(null)}>{t("Отменить")}</Button>
          <Button variant="stop" loading={deleting} aria-describedby="removal-source removal-scope" onClick={() => void remove()}>{t("deleteMeetingConfirm")}</Button>
        </div>
      </div> : <div className="meetings-list" aria-busy={loading || !!opening}>
        {projectId && <div className="meetings-filter"><Checkbox checked={allProjects} onChange={event => setAllProjects(event.target.checked)}>{t("Все проекты")}</Checkbox></div>}
        <div className="meetings-search">
          <Input
            id="meetings-search"
            type="search"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder={t("searchByTitleOrProject")}
            aria-label={t("searchSavedMeetings")}
            aria-controls="meetings-results"
          />
          <IconButton
            icon="close"
            size="small"
            disabled={!searchQuery}
            onClick={() => { setSearchQuery(""); dialog.current?.querySelector<HTMLInputElement>("#meetings-search")?.focus(); }}
            aria-label={t("clearSearch")}
            title={t("clearSearch")}
          />
        </div>
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
        {notice && <p className="materials-help" role="status">{t(notice)}</p>}
        <div id="meetings-results">
          {loading ? <p className="materials-help" role="status">{t("loading")}</p> : listFailed ? <>
            <p className="settings-error" role="alert">{t("Не удалось прочитать сохранённые встречи.")}</p>
            <Button icon="refresh" size="compact" onClick={() => void refresh()}>{t("Загрузить снова")}</Button>
          </> : (() => {
            const scopedMeetings = filterMeetings(meetings, { query: "", projectId, allProjects });
            const visibleMeetings = filterMeetings(meetings, { query: searchQuery, projectId, allProjects });
            if (!scopedMeetings.length) return <p className="materials-help" role="status">{t("Здесь будут сохранённые встречи.")}</p>;
            if (!visibleMeetings.length) return <p className="materials-help" role="status">{t("noMatchingMeetings")}</p>;
            return visibleMeetings.map(meeting => <div className="meeting-entry" key={meeting.id}>
              <Button className="meeting-item" variant="quiet" disabled={!!opening} loading={opening === meeting.id} onClick={() => void choose(meeting.id)}>
                <span><strong id={"meeting-" + meeting.id}>{meeting.title}</strong>{meeting.projectName && <small>{meeting.projectName}</small>}<small>{new Date(meeting.startedAt).toLocaleString(locale === "en" ? "en-US" : "ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{meeting.interrupted ? t(" — восстановлена после закрытия") : ""}</small></span>
              </Button>
              <div className="meeting-entry-actions">
                <Button variant="quiet" size="compact" disabled={!!opening} aria-describedby={"meeting-" + meeting.id} onClick={() => void choose(meeting.id, true)}>{t("Разобрать")}</Button>
                <Button className="meeting-delete" id={"delete-" + meeting.id} variant="quiet" size="compact" disabled={!!opening || meeting.id === currentId}
                  aria-describedby={"meeting-" + meeting.id}
                  onClick={event => { returnTo.current = event.currentTarget.id; setError(""); setNotice(""); setTarget(meeting); }}>{t("deleteMeeting")}</Button>
              </div>
              {meeting.id === currentId && <small className="meeting-current">{t("deleteMeetingCurrent")}</small>}
            </div>);
          })()}
        </div>
      </div>}
    </dialog>
  </>;
}
