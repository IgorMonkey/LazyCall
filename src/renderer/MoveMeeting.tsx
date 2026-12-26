import { useEffect, useState } from "react";
import type { MeetingSummary, Project } from "../shared";
import { useI18n } from "./i18n";
import { Button, Field, Select } from "./ui";

export function MoveMeeting({ meeting, current, onMove, busy, onCancel }: {
  meeting: MeetingSummary; current: boolean; onMove: (id: string | null, label: string) => Promise<void>;
  busy: boolean; onCancel: () => void;
}) {
  const { t } = useI18n();
  const [projects, setProjects] = useState<Project[]>();
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const [to, setTo] = useState("");
  useEffect(() => {
    let live = true;
    setFailed(false);
    window.callme.listProjects().then(next => {
      if (live) setProjects(next.filter(p => !p.archived && p.id !== meeting.projectId));
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [revision, meeting.projectId]);
  const destination = projects?.find(project => project.id === to);
  return <section className="meetings-list meeting-removal" aria-busy={busy}>
    <div><strong>{meeting.title}</strong><small>{meeting.projectName || t("Без проекта")}</small></div>
    {failed ? <div role="alert">{t("Не удалось прочитать проекты.")}
      <Button size="compact" icon="refresh" onClick={() => retry(revision + 1)}>{t("Загрузить снова")}</Button></div> :
      !projects ? <div className="project-loading" role="status" aria-label={t("loading")}><span /></div> :
      !projects.length && !meeting.projectId ? <p>{t("Сначала создайте проект.")}</p> : <>
        <Field label={t("Куда перенести")} id="move-destination">
          <Select id="move-destination" value={to} disabled={busy} onChange={event => setTo(event.target.value)} autoFocus>
            <option value="" disabled>{t("Выберите проект")}</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            {meeting.projectId && <option value="none">{t("Без проекта")}</option>}
          </Select>
        </Field>
        <p className="materials-help">{t("Встреча, итоги и черновик перейдут вместе. Файлы проекта останутся на месте. Связи с задачами других проектов удалятся.")}</p>
        {current && <p className="materials-help">{t("Открытая встреча закроется. Сохранённый черновик с вложениями останется во встрече.")}</p>}
      </>}
    <div className="meeting-removal-actions">
      <Button className="meeting-cancel" variant="quiet" disabled={busy} onClick={onCancel}>{t("Отменить")}</Button>
      <Button variant="primary" loading={busy} disabled={!destination && to !== "none"}
        onClick={() => void onMove(destination?.id ?? null, destination?.name ?? t("Без проекта"))}>{t("Перенести")}</Button>
    </div>
  </section>;
}
