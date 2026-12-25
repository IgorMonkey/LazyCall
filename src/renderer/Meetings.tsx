import { useRef, useState } from "react";
import type { MeetingSummary } from "../shared";
import { filterMeetings } from "./meeting-filter";
import { Button, Checkbox, IconButton, Input } from "./ui";
import { useI18n } from "./i18n";

export function Meetings({ disabled, onOpen, projectId }: { disabled: boolean; onOpen: (id: string, review: boolean) => Promise<void>; projectId?: string }) {
  const { locale, t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState("");
  const [error, setError] = useState("");
  const [allProjects, setAllProjects] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const open = async () => {
    setSearchQuery(""); // A reopened dialog starts with an empty text query; the project scope is preserved.
    dialog.current?.showModal(); setLoading(true); setError("");
    try { setMeetings(await window.callme.listMeetings()); }
    catch { setError("Не удалось прочитать сохранённые встречи."); }
    finally { setLoading(false); }
  };
  const choose = async (id: string, review = false) => {
    setOpening(id); setError("");
    try { await onOpen(id, review); dialog.current?.close(); }
    catch { setError("Не удалось открыть встречу. Попробуйте ещё раз."); }
    finally { setOpening(""); }
  };
  return <>
    <Button className="header-meetings-trigger" variant="quiet" icon="history" disabled={disabled} onClick={() => void open()} aria-label={t("Встречи")} aria-haspopup="dialog" title={disabled ? t("Завершите текущую встречу, чтобы открыть другую") : undefined}><span className="header-action-label">{t("Встречи")}</span></Button>
    <dialog ref={dialog} className="meetings-dialog" aria-labelledby="meetings-title" onCancel={event => { if (opening) event.preventDefault(); }}>
      <div className="settings-heading"><h2 id="meetings-title">{t("Сохранённые встречи")}</h2><IconButton icon="close" disabled={!!opening} onClick={() => dialog.current?.close()} aria-label={t("Закрыть список встреч")} /></div>
      <div className="meetings-list" aria-busy={loading || !!opening}>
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
        <div id="meetings-results">
          {loading ? <p className="materials-help" role="status">{t("loading")}</p> : (() => {
            const scopedMeetings = filterMeetings(meetings, { query: "", projectId, allProjects });
            const visibleMeetings = filterMeetings(meetings, { query: searchQuery, projectId, allProjects });
            if (!scopedMeetings.length) return <p className="materials-help" role="status">{t("Здесь будут сохранённые встречи.")}</p>;
            if (!visibleMeetings.length) return <p className="materials-help" role="status">{t("noMatchingMeetings")}</p>;
            return visibleMeetings.map(meeting => <div className="meeting-entry" key={meeting.id}>
              <Button className="meeting-item" variant="quiet" disabled={!!opening} loading={opening === meeting.id} onClick={() => void choose(meeting.id)}>
                <span><strong id={"meeting-" + meeting.id}>{meeting.title}</strong>{meeting.projectName && <small>{meeting.projectName}</small>}<small>{new Date(meeting.startedAt).toLocaleString(locale === "en" ? "en-US" : "ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{meeting.interrupted ? t(" — восстановлена после закрытия") : ""}</small></span>
              </Button>
              <Button variant="quiet" size="compact" disabled={!!opening} aria-describedby={"meeting-" + meeting.id} onClick={() => void choose(meeting.id, true)}>{t("Разобрать")}</Button>
            </div>);
          })()}
        </div>
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
      </div>
    </dialog>
  </>;
}
