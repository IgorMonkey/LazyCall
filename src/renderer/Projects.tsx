import { useRef, useState } from "react";
import type { Project, ProjectInput, WorkspaceSnapshot } from "../shared";
import { Button, Field, Icon, IconButton, Input, TextArea } from "./ui";
import type { BrowseMeetings } from "./Meetings";
import { useI18n } from "./i18n";

type Mode = "list" | "new" | Project;

export function Projects({ workspace, browse, disabled, onSelected, onUpdated }: { workspace: WorkspaceSnapshot; browse: BrowseMeetings; disabled: boolean; onSelected: (id: string | null) => Promise<void>; onUpdated: () => Promise<void> }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const [archived, setArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [listFailed, setListFailed] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [mode, setMode] = useState<Mode>("list");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const editing = typeof mode === "object" ? mode : null;
  const refresh = async () => {
    const attempt = ++request.current;
    setLoading(true); setListFailed(false); setError("");
    try {
      const next = await window.callme.listProjects();
      if (request.current === attempt) setProjects(next);
    } catch { if (request.current === attempt) setListFailed(true); }
    finally { if (request.current === attempt) setLoading(false); }
  };
  const open = () => { setArchived(false); setQuery(""); setMode("list"); setName(""); setDescription(""); setError(""); dialog.current?.showModal(); void refresh(); };
  const showNew = () => { setMode("new"); setName(""); setDescription(""); setError(""); };
  const showEdit = (project: Project) => { setMode(project); setName(project.name); setDescription(project.description); setError(""); };
  const select = async (id: string | null) => {
    if (id === (workspace.project?.id ?? null)) { dialog.current?.close(); return; }
    setSaving(true); setError("");
    try { await onSelected(id); dialog.current?.close(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const save = async () => {
    if (saving) return;
    const input: ProjectInput = { name: name.trim(), description: description.trim() };
    if (!input.name) { setError(t("Введите название проекта.")); return; }
    setSaving(true); setError("");
    try {
      const project = editing ? await window.callme.updateProject(editing.id, input) : await window.callme.createProject(input);
      setProjects(old => editing ? old.map(item => item.id === project.id ? project : item) : [...old, project]);
      if (editing) { await onUpdated(); dialog.current?.close(); }
      else { setMode("list"); setQuery(""); await onSelected(project.id); dialog.current?.close(); }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const archive = async (item: Project) => {
    setSaving(true); setError("");
    try {
      const updated = await window.callme.archiveProject(item.id, !item.archived);
      const next = projects.map(row => row.id === item.id ? updated : row);
      setProjects(next);
      setMode("list"); setQuery("");
      setArchived(!!updated.archived);
      if (item.id === workspace.project?.id) await onUpdated();
    } catch { setError("Не удалось изменить архив. Попробуйте ещё раз."); }
    finally { setSaving(false); }
  };
  const current = workspace.project;
  const search = query.trim().toLocaleLowerCase();
  const matches = (project: Project | null) => !search ||
    (project?.name ?? t("Без проекта")).toLocaleLowerCase().includes(search) ||
    project?.description.toLocaleLowerCase().includes(search);
  const filtered = projects.filter(project => !!project.archived === archived);
  const rows = (archived ? filtered : [null, ...filtered]).filter(matches);
  const canBrowseArchive = projects.some(row => row.archived);
  const back = () => { setMode("list"); setError(""); };
  const form = mode !== "list";
  const title = mode === "new" ? t("Новый проект") : editing ? t("Изменить проект") : t("Проекты");
  return <>
    <Button className="project-picker-trigger" variant="quiet" icon="chevron" disabled={disabled} onClick={open} aria-haspopup="dialog" title={disabled ? t("Завершите текущую операцию") : current?.name || t("Выбрать или изменить проект")}><span>{current?.name || t("Без проекта")}</span></Button>
    <dialog ref={dialog} className={"projects-dialog" + (form ? " is-form" : "")} aria-labelledby="projects-title" onCancel={event => { if (saving || (!form && archived)) event.preventDefault(); if (!saving && !form && archived) { setArchived(false); setQuery(""); } }}>
      <div className="settings-heading"><h2 id="projects-title">{title}</h2>
        {!form && !archived && <Button size="compact" variant="quiet" icon="plus" disabled={saving} onClick={showNew}>{t("Новый проект")}</Button>}
        <IconButton icon="close" disabled={saving} onClick={() => dialog.current?.close()} aria-label={t("Закрыть проекты")} /></div>
      {!form && !loading && !listFailed && <>
        {canBrowseArchive && <div className="project-tabs">
          {[false, true].map(value => <Button key={String(value)} size="compact" variant="quiet" aria-pressed={archived === value} disabled={saving} onClick={() => { setArchived(value); setQuery(""); setError(""); }}>{t(value ? "Архив" : "Активные")}</Button>)}
        </div>}
        {filtered.length >= 6 && <Input type="search" className="project-search"
          aria-label={t("Найти проект")} placeholder={t("Найти проект")} value={query} onChange={event => setQuery(event.target.value)} />}
      </>}
      <div className="projects-body" aria-busy={loading || saving}>
        {form ? <section className="project-form" aria-label={title}>
          <Field id="project-name" label={t("Название")}><Input id="project-name" maxLength={100} value={name} disabled={saving}
            onChange={event => setName(event.target.value)} onKeyDown={event => {
              if (event.key !== "Enter" || event.repeat || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
              event.preventDefault();
              void save();
            }} autoFocus /></Field>
          <Field id="project-description" label={t("Описание (необязательно)")}><TextArea id="project-description" rows={4} maxLength={4000} value={description} disabled={saving} onChange={event => setDescription(event.target.value)} /></Field>
          {editing && <div className="archive-project">
            <Button icon="archive" variant="quiet" size="compact" disabled={saving} onClick={() => void archive(editing)}>{t("В архив")}</Button>
            <small>{t("Скрывает проект из списка. Встречи остаются доступны.")}</small>
          </div>}
        </section> : <>

          {loading ? <div className="project-loading" role="status" aria-label={t("loading")}><span /><span /></div> :
           listFailed ? <div role="alert" className="project-failure">{t("Не удалось прочитать проекты.")}
             <Button size="compact" icon="refresh" onClick={() => void refresh()}>{t("Загрузить снова")}</Button></div> :
           <div className={"projects-list" + (archived ? " in-archive" : "")}>
            {!rows.length && <p className="materials-help" role="status">{t("Проекты не найдены")}</p>}
            {rows.map(project => {
              const selected = project?.id === current?.id;
              const label = project?.name ?? t("Без проекта");
              const historyLabel = t("Встречи") + " — " + label;
              const editLabel = t("Изменить проект") + " " + label;
              return <div key={project?.id ?? "none"} className="project-row" data-current={selected || undefined}>
                <Button className="project-item" variant="quiet" icon={project ? "folder" : "mic"}
                  aria-current={selected || undefined} disabled={saving || archived} onClick={() => void select(project?.id ?? null)}>
                  <span><strong>{label}</strong>{project?.description && <small>{project.description}</small>}</span>
                  {selected && <Icon name="check" />}
                </Button>
                <IconButton icon="history" disabled={saving} aria-label={historyLabel} title={historyLabel}
                  onClick={event => {
                    const trigger = event.currentTarget;
                    dialog.current?.close();
                    browse({ id: project?.id ?? null, name: label, back: () => {
                      dialog.current?.showModal();
                      trigger.focus();
                    } });
                  }} />
                {project && (archived ? <Button variant="quiet" disabled={saving} size="compact" onClick={() => void archive(project)}>{t("Восстановить")}</Button> :
                <IconButton icon="edit" disabled={saving} onClick={() => showEdit(project)} title={editLabel} aria-label={editLabel} />)}
              </div>;
            })}
          </div>}
        </>}
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
      </div>
      {form && <div className="settings-actions project-actions"><Button variant="quiet" disabled={saving} onClick={back}>{t("Назад")}</Button><Button variant="primary" loading={saving} onClick={() => void save()}>{editing ? t("Сохранить") : t("Создать проект")}</Button></div>}
    </dialog>
  </>;
}
