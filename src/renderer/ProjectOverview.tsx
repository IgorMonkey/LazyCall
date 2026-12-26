import { useEffect, useRef, useState } from "react";
import type { Project, ProjectOverviewItem, TaskRef } from "../shared";
import { useI18n } from "./i18n";
import { Button, Checkbox, IconButton, Input, Select } from "./ui";
import { ResultEvidence, resultDetails } from "./ResultEvidence";

function useOverview(projectId: string, revision: number) {
  const [data, setData] = useState<{ id: string; items?: ProjectOverviewItem[]; failed?: boolean }>();
  useEffect(() => {
    let live = true;
    if (projectId) window.callme.projectOverview(projectId).then(items => {
      if (live) setData({ id: projectId, items });
    }).catch(() => { if (live) setData({ id: projectId, failed: true }); });
    return () => { live = false; };
  }, [projectId, revision]);
  return data?.id === projectId ? data : undefined;
}

const refFor = (projectId: string, item: ProjectOverviewItem): TaskRef => ({ projectId, sessionId: item.sessionId, itemId: item.id });
const keyFor = (item: ProjectOverviewItem) => item.sessionId + ":" + item.id;

function RelatedTasks({ item, projects, disabled, onLink, onCancel }: {
  item: ProjectOverviewItem; projects: Project[]; disabled: boolean; onLink: (other: TaskRef) => void; onCancel: () => void;
}) {
  const { t, locale } = useI18n();
  const [id, setId] = useState(projects.length === 1 ? projects[0].id : "");
  const [revision, retry] = useState(0);
  const [query, search] = useState("");
  const data = useOverview(id, revision);
  const tasks = data?.items?.filter(other => other.type === "task" &&
    !item.links.some(link => link.sessionId === other.sessionId && link.itemId === other.id) &&
    other.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section className="related-tasks" onKeyDown={event => {
    if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); if (!disabled) onCancel(); }
  }}>
    <div className="related-heading">
      <strong>{t("Связать с задачей другого проекта")}</strong>
      <IconButton icon="close" disabled={disabled} aria-label={t("Отменить")} onClick={onCancel} />
    </div>
    {!projects.length ? <span>{t("Сначала создайте ещё один проект.")}</span> :
      <Select aria-label={t("Другой проект")} autoFocus value={id} disabled={disabled} onChange={event => { setId(event.target.value); search(""); }}>
        <option value="" disabled>{t("Выберите проект")}</option>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </Select>}
    {id && (data?.failed ? <Button icon="refresh" size="compact" onClick={() => retry(revision + 1)}>{t("Загрузить снова")}</Button> :
      !tasks ? <div className="project-loading" role="status" aria-label={t("loading")}><span /><span /></div> : <>
        {(query || tasks.length > 5) && <Input type="search" aria-label={t("Найти задачу")} placeholder={t("Найти задачу")} value={query} onChange={event => search(event.target.value)} />}
        {!tasks.length && <span>{t("Нет подходящих подтверждённых задач.")}</span>}
        {tasks.map(task => <Button variant="quiet" className="task-choice" key={keyFor(task)} disabled={disabled}
          icon="link" onClick={() => onLink(refFor(id, task))}>
          <span>{task.text}<small>{task.title || new Date(task.startedAt).toLocaleDateString(locale)}{task.handled && " — " + t("Выполненная задача")}</small></span>
        </Button>)}
      </>)}
  </section>;
}

export function ProjectOverview({ projectId, visit, onOpen, onChange, time, disabled, onBusy }: {
  projectId: string; visit: number; onOpen: (sessionId: string, itemId: string) => void; onChange: () => void; time: (ms: number) => string;
  disabled: boolean; onBusy: (busy: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const [revision, reload] = useState(0);
  const data = useOverview(projectId, revision + visit);
  const [projects, setProjects] = useState<Project[]>([]);
  const [linking, setLinking] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [closed, showClosed] = useState(false);
  const [changed, setChanged] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = () => { setLinking(""); trigger.current?.focus(); };
  async function mutate(action: () => Promise<void>, item: ProjectOverviewItem, keepVisible = false) {
    onBusy(true); setError("");
    try {
      await action();
      setChanged(keepVisible ? keyFor(item) : "");
      cancel(); onChange(); reload(n => n + 1);
    } catch { setError(keyFor(item)); }
    finally { onBusy(false); }
  }
  if (data?.failed) return <div className="project-failure" role="alert">{t("Не удалось загрузить обзор проекта.")}
    <Button size="compact" icon="refresh" onClick={() => reload(n => n + 1)}>{t("Загрузить снова")}</Button></div>;
  if (!data?.items) return <div className="project-loading" role="status" aria-label={t("loading")}><span /><span /><span /></div>;
  if (!data.items.length) return <p className="materials-help">{t("Здесь появятся подтверждённые итоги встреч проекта.")}</p>;
  const filtered = data.items.filter(item => (!item.handled || closed || keyFor(item) === changed) &&
    [item.text, item.title, item.assignee, item.dueDate].some(value => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  const groups = { task: t("Задачи"), question: t("Открытые вопросы"), decision: t("Решения") };
  return <div className="project-overview">
    <div className="overview-search">
      <Input type="search" aria-label={t("Поиск по итогам")} placeholder={t("Поиск по итогам")} value={query} disabled={disabled}
        onChange={event => { setQuery(event.target.value); setLinking(""); setChanged(""); }} />
      {data.items.some(item => item.handled) && <Checkbox checked={closed} disabled={disabled}
        onChange={e => { showClosed(e.target.checked); setChanged(""); setLinking(""); }}>{t("Включая закрытые")}</Checkbox>}
    </div>
    {!filtered.length && <p className="materials-help" role="status">{t(query ? "Ничего не найдено" : "Нет открытых задач и вопросов.")}</p>}
    {Object.entries(groups).map(([type, title]) => {
      const rows = filtered.filter(row => row.type === type);
      return rows.length > 0 && <section key={type}>
        <h3>{type === "question" && rows.some(row => row.handled) ? t("Вопросы") : title}<span>{rows.length}</span></h3>
        {rows.map(item => {
          const key = keyFor(item);
          const ref = refFor(projectId, item);
          const date = new Date(item.startedAt).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
          const action = item.type === "task" ? item.handled ? t("Вернуть в работу") : t("Отметить выполненной") :
            item.handled ? t("Открыть снова") : t("Закрыть вопрос");
          return <article className="overview-item" key={key}>
            <div className="overview-content">
              <div className="overview-source">
                <Button variant="quiet" size="compact" icon="history" disabled={disabled} title={t("Открыть встречу")}
                  onClick={() => onOpen(item.sessionId, item.id)}>{date}{item.title && " — " + item.title}</Button>
                {item.handled && <small>{t(item.type === "task" ? "Выполненная задача" : "Закрытый вопрос")}</small>}
              </div>
              <p>{item.text}</p>
              {resultDetails(item) && <small>{resultDetails(item)}</small>}
            </div>
            <ResultEvidence quotes={item.evidence} time={time}>
              {item.type === "task" && <IconButton icon="link" aria-label={t("Связать задачи")} title={t("Связать задачи")} aria-expanded={linking === key} disabled={disabled}
                onClick={async event => {
                  if (linking === key) { cancel(); return; }
                  trigger.current = event.currentTarget;
                  onBusy(true); setError("");
                  try {
                    const list = await window.callme.listProjects();
                    setProjects(list.filter(project => !project.archived && project.id !== projectId));
                    setLinking(key);
                  } catch { setError(key); } finally { onBusy(false); }
                }} />}
              {item.type !== "decision" && <IconButton icon={item.handled ? "refresh" : "check"} title={action} aria-label={action}
                disabled={disabled} onClick={() => void mutate(() => window.callme.setOverviewHandled({
                  ...ref, handled: !item.handled, revision: item.revision ?? 0
                }), item, true)} />}
            </ResultEvidence>
            {item.links.map(link => <div className="linked-task" key={link.sessionId + ":" + link.itemId}>
              <Button icon="link" variant="quiet" size="compact" disabled={disabled} title={t("Открыть встречу")}
                onClick={() => onOpen(link.sessionId, link.itemId)}><span><b>{link.projectName}</b> — {link.text}</span></Button>
              <IconButton icon="close" size="small" disabled={disabled} title={t("Убрать связь")} aria-label={t("Убрать связь")}
                onClick={() => void mutate(() => window.callme.linkTasks(ref, { projectId: link.projectId, sessionId: link.sessionId, itemId: link.itemId }, false), item)} />
            </div>)}
            {linking === key && <RelatedTasks item={item} projects={projects} disabled={disabled} onCancel={cancel}
              onLink={other => void mutate(() => window.callme.linkTasks(ref, other, true), item)} />}
            {error === key && <div role="alert" className="settings-error">{t("Не удалось сохранить изменения.")}
              <Button variant="quiet" size="compact" icon="refresh" onClick={() => { setError(""); setLinking(""); reload(n => n + 1); }}>{t("Обновить список")}</Button></div>}
          </article>;
        })}
      </section>;
    })}
  </div>;
}
