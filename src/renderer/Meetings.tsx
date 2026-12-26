import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { MeetingSummary } from "../shared";
import { ProjectOverview } from "./ProjectOverview";
import { MoveMeeting } from "./MoveMeeting";
import { useMeetingSearch } from "./useMeetingSearch";
import { Button, Checkbox, Icon, IconButton, Input } from "./ui";
import { useI18n } from "./i18n";

type ProjectScope = { id: string | null; name: string; back?: () => void; overview?: boolean };
export type BrowseMeetings = (scope?: ProjectScope) => void;

export type HistoryReturn = { label: string; restore: () => void };

export function Meetings({ ref, projectName: activeName, time, releaseCurrent, disabled, onOpen, projectId: activeId, currentId, onHistoryChange, onReturnChange }: {
  ref: React.Ref<BrowseMeetings>; projectName?: string;
  disabled: boolean; onOpen: (id: string, review: boolean, resumeDraft?: boolean, itemId?: string, back?: HistoryReturn) => Promise<void>; projectId?: string;
  onReturnChange: (path?: HistoryReturn) => void; currentId: string; onHistoryChange: () => void; time: (ms: number) => string; releaseCurrent: () => Promise<boolean>;
}) {
  const { locale, t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState("");
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState<{ projectId?: string; projectName?: string }>({});
  const { projectId, projectName } = origin;
  const [shown, setShown] = useState(false);
  const [visit, setVisit] = useState(0);
  const [scope, setScope] = useState<ProjectScope>();
  const [expandedProject, setExpandedProject] = useState<string>();
  const allProjects = !scope && (!projectId || expandedProject === projectId);
  const filterId = scope ? scope.id : projectId;
  const [searchQuery, setSearchQuery] = useState("");
  const [target, setTarget] = useState<MeetingSummary | null>(null);
  const [moving, setMoving] = useState<MeetingSummary>();
  const [overview, setOverview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [movedTo, setMovedTo] = useState("");
  const scopedId = allProjects ? undefined : filterId;
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [listFailed, setListFailed] = useState(false);
  const search = useMeetingSearch(meetings, scopedId, searchQuery, shown && !overview && !loading && !listFailed && !moving && !target);
  const request = useRef(0);
  const returnTo = useRef("");
  useLayoutEffect(() => {
    if (target || moving) dialog.current?.querySelector<HTMLButtonElement>(".meeting-cancel")?.focus();
    else if (returnTo.current) {
      (document.getElementById(returnTo.current) ?? document.getElementById("meetings-search"))?.focus();
      returnTo.current = "";
    }
  }, [target, moving]);
  const refresh = async (background = false) => {
    const attempt = ++request.current;
    if (!background) setLoading(true);
    setListFailed(false);
    try {
      const next = await window.callme.listMeetings();
      if (attempt === request.current) setMeetings(next);
    } catch { if (attempt === request.current) setListFailed(true); }
    finally { if (attempt === request.current) setLoading(false); }
  };
  const open = (project?: ProjectScope) => {
    onReturnChange();
    setOrigin({ projectId: activeId, projectName: activeName });
    setShown(true);
    setScope(project); setMoving(undefined); setOverview(!!project?.overview); setMovedTo("");
    setSearchQuery(""); // A reopened dialog starts with an empty text query; the project scope is preserved.
    dialog.current?.showModal(); setNotice(""); setError(""); setTarget(null);
    if (!project?.overview) void refresh();
  };
  useImperativeHandle(ref, () => open);
  const back = () => {
    dialog.current?.close();
    scope?.back?.();
  };
  const move = async (id: string | null, label: string) => {
    if (!moving || busy) return;
    setBusy(true); setError("");
    try {
      if (moving.id === currentId && !await releaseCurrent()) { dialog.current?.close(); return; }
      await window.callme.moveMeeting(moving.id, moving.projectId ?? null, id);
      setMovedTo(label);
      setNotice("Встреча перенесена в «{project}»");
      onHistoryChange(); setMoving(undefined); returnTo.current = "meetings-search";
      void refresh();
    } catch { setError("Не удалось перенести встречу. Проверьте проект и повторите попытку."); }
    finally { setBusy(false); }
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
  const choose = async (id: string, review = false, resumeDraft = false, itemId?: string) => {
    // The dialog stays mounted, including expanded evidence, filters and link controls.
    const list = dialog.current?.querySelector<HTMLElement>(".meetings-list");
    const top = list?.scrollTop ?? 0;
    const source = document.activeElement;
    const path: HistoryReturn = {
      label: overview ? "К итогам проекта" : searchQuery.trim() ? "К результатам поиска" : "К списку встреч",
      restore: () => {
        setShown(true);
        dialog.current?.showModal();
        if (overview) setVisit(n => n + 1);
        else if (!searchQuery.trim()) void refresh(true);
        if (source instanceof HTMLElement && dialog.current?.contains(source)) source.focus({ preventScroll: true });
        if (list) list.scrollTop = top;
      }
    };
    setOpening(id); setError(""); setNotice("");
    try { await onOpen(id, review, resumeDraft, itemId, path); dialog.current?.close(); }
    catch { setError("Не удалось открыть встречу. Попробуйте ещё раз."); }
    finally { setOpening(""); }
  };
  return <>
    <Button className="header-meetings-trigger" variant="quiet" icon="history" disabled={disabled} onClick={() => void open()} aria-label={t("Встречи")} aria-haspopup="dialog" title={disabled ? t("Завершите текущую встречу, чтобы открыть другую") : undefined}><span className="header-action-label">{t("Встречи")}</span></Button>
    <dialog ref={dialog} onClose={() => setShown(false)} className="meetings-dialog" aria-labelledby="meetings-title" onCancel={event => {
      if (busy || moving) { event.preventDefault(); if (!busy) { setMoving(undefined); setError(""); } return; }
      if (opening || target) event.preventDefault();
      if (target && !deleting) setTarget(null);
      else if (!target && !opening && scope) { event.preventDefault(); back(); }
    }}>
      <div className="settings-heading">
        {scope?.back && !target && !moving && <IconButton icon="back" title={t("К проектам")} aria-label={t("К проектам")} disabled={!!opening || busy} onClick={back} />}
        <h2 id="meetings-title">{moving ? t("Перенести встречу") : target ? t("deleteMeetingTitle") : scope?.id ? scope.name : scope ? t("Встречи") + " — " + scope.name : overview ? projectName : t("Сохранённые встречи")}</h2>
        <IconButton icon="close" disabled={!!opening || deleting || busy} onClick={() => {
          if (moving) { setMoving(undefined); setError(""); }
          else if (target) setTarget(null);
          else dialog.current?.close();
        }} aria-label={t(target || moving ? "Отменить" : "Закрыть список встреч")} />
      </div>
        {!target && !moving && scopedId && <div className="project-tabs">
          {[false, true].map(value => <Button key={String(value)} variant="quiet" size="compact" aria-pressed={overview === value} disabled={busy || !!opening}
            onClick={() => {
              if (overview === value) return;
              setOverview(value);
              dialog.current?.querySelector(".meetings-list")?.scrollTo(0, 0);
              setError(""); setNotice("");
              if (!value) void refresh();
            }}>{t(value ? "Итоги проекта" : "Встречи")}</Button>)}
        </div>}
      {moving ? <>
        {error && <p role="alert" className="settings-error move-error">{t(error)}</p>}
        <MoveMeeting meeting={moving} current={moving.id === currentId} busy={busy} onMove={move}
          onCancel={() => { setMoving(undefined); setError(""); }} />
      </> : target ? <div className="meetings-list meeting-removal" aria-busy={deleting}>
        <div id="removal-source"><strong>{target.title}</strong><small>{target.projectName || t("Без проекта")} — {new Date(target.startedAt).toLocaleString(locale)}</small></div>
        <p id="removal-scope">{t("deleteMeetingScope")}</p>
        <p className="materials-help">{t("deleteMeetingCopies")}</p>
        <div className="meeting-removal-actions">
          <Button className="meeting-cancel" disabled={deleting} aria-describedby="removal-source removal-scope" onClick={() => setTarget(null)}>{t("Отменить")}</Button>
          <Button variant="stop" loading={deleting} aria-describedby="removal-source removal-scope" onClick={() => void remove()}>{t("deleteMeetingConfirm")}</Button>
        </div>
      </div> : <>
        {!overview && <div className="history-tools">
        {!scope && projectId && <div className="meetings-filter"><span>{allProjects ? "" : projectName}</span><Checkbox checked={allProjects} onChange={event => setExpandedProject(event.target.checked ? projectId : undefined)}>{t("Все проекты")}</Checkbox></div>}

        <div className="meetings-search">
          <Icon name="search" />
          <Input
            id="meetings-search"
            type="search" maxLength={500}
            value={searchQuery}
            onChange={event => { setSearchQuery(event.target.value); dialog.current?.querySelector(".meetings-list")?.scrollTo(0, 0); }}
            placeholder={t(scope ? "Название или текст встречи" : "searchByTitleOrProject")}
            aria-label={t("searchSavedMeetings")}
            aria-controls="meetings-results"
          />
          {searchQuery && <IconButton
            icon="close"
            size="small"
            onClick={() => { setSearchQuery(""); dialog.current?.querySelector<HTMLInputElement>("#meetings-search")?.focus(); }}
            aria-label={t("clearSearch")}
            title={t("clearSearch")}
          />}
        </div>
        </div>}
        <div className="meetings-list" aria-busy={loading || !!opening}>
        {overview && scopedId ? <>
          {error && <p role="alert" className="settings-error">{t(error)}</p>}
          <ProjectOverview projectId={scopedId} visit={visit} onOpen={(id, itemId) => void choose(id, true, false, itemId)} onChange={onHistoryChange} time={time}
            onBusy={setBusy} disabled={busy || !!opening} />
        </> : <>
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
        {notice && <p className="materials-help" role="status">{t(notice, { project: movedTo })}</p>}
        {search.failed && <div role="alert" className="project-failure">{t("Поиск по тексту недоступен. Показаны совпадения по названию и проекту.")}
          <Button size="compact" variant="quiet" icon="refresh" onClick={search.retry}>{t("Повторить")}</Button></div>}
        <div id="meetings-results" aria-busy={search.pending}>
          {loading ? <div className="project-loading" role="status" aria-label={t("loading")}><span /><span /></div> : listFailed ? <>
            <p className="settings-error" role="alert">{t("Не удалось прочитать сохранённые встречи.")}</p>
            <Button icon="refresh" size="compact" onClick={() => void refresh()}>{t("Загрузить снова")}</Button>
          </> : (() => {
            const visibleMeetings = search.rows;
            if (!visibleMeetings.length && search.pending) return <div className="project-loading" role="status" aria-label={t("loading")}><span /><span /></div>;
            if (!visibleMeetings.length && search.failed) return null;
            if (!visibleMeetings.length && !search.query) return <p className="materials-help" role="status">{t("Здесь будут сохранённые встречи.")}</p>;
            if (!visibleMeetings.length) return <p className="materials-help" role="status">{t("noMatchingMeetings")}</p>;
            return visibleMeetings.map(meeting => <div className="meeting-entry" key={meeting.id} data-match={meeting.match ? true : undefined}>
              <Button className="meeting-item" variant="quiet" disabled={!!opening} loading={opening === meeting.id} onClick={() => void choose(meeting.id)}>
                <span><strong id={"meeting-" + meeting.id}>{meeting.title}</strong>{allProjects && meeting.projectName && <small>{meeting.projectName}</small>}<small>{new Date(meeting.startedAt).toLocaleString(locale === "en" ? "en-US" : "ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{meeting.interrupted ? t(" — восстановлена после закрытия") : ""}</small>
                  {meeting.match && <Match text={meeting.match} query={search.query} />}</span>
              </Button>
              <div className="meeting-entry-actions">
                {meeting.hasTaskDraft && <Button size="compact" disabled={!!opening} aria-describedby={"meeting-" + meeting.id}
                  onClick={() => void choose(meeting.id, true, true)}>{t("Продолжить задачу")}</Button>}
                <Button variant="quiet" size="compact" disabled={!!opening} aria-describedby={"meeting-" + meeting.id} onClick={() => void choose(meeting.id, true)}>{t("Разобрать")}</Button>
                <IconButton icon="move" id={"move-" + meeting.id} aria-label={t("Перенести встречу")} title={t("Перенести встречу")}
                  disabled={!!opening} aria-describedby={"meeting-" + meeting.id}
                  onClick={event => { returnTo.current = event.currentTarget.id; setError(""); setNotice(""); setMoving(meeting); }} />
                <IconButton icon="trash" className="meeting-delete" id={"delete-" + meeting.id} aria-label={t("deleteMeeting")} title={t("deleteMeeting")} disabled={!!opening || meeting.id === currentId}
                  aria-describedby={"meeting-" + meeting.id}
                  onClick={event => { returnTo.current = event.currentTarget.id; setError(""); setNotice(""); setTarget(meeting); }} />
              </div>
              {meeting.id === currentId && <small className="meeting-current">{t("deleteMeetingCurrent")}</small>}
            </div>);
          })()}
        </div>
        </>}
        </div>
      </>}
    </dialog>
  </>;
}

function Match({ text, query }: { text: string; query: string }) {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  return <small className="meeting-match">{start < 0 ? text : <>
    {text.slice(0, start)}<mark>{text.slice(start, start + query.length)}</mark>{text.slice(start + query.length)}
  </>}</small>;
}
