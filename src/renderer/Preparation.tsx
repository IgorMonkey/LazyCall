import { useEffect, useRef, useState } from "react";
import type { ProjectKnowledge, WorkspaceSnapshot } from "../shared";
import { Button, IconButton, Select } from "./ui";
import { useI18n } from "./i18n";
import { ResultEvidence } from "./ResultEvidence";
import "./preparation.css";

type Clock = (ms: number) => string;

const examples = {
  ru: [
    ["Менеджер проекта", "Олег, пришли до четверга план запуска с датой пилота и рисками.", "Подготовить план запуска с датой пилота и рисками.", "Олег, до четверга"],
    ["Backend", "Для чужой заявки тоже отдаём 404. Данные клиента возвращать нельзя.", "Вернуть 404 без данных клиента при запросе чужой заявки.", ""],
    ["Frontend", "Если запрос упал, сохраним фильтры и дадим повторить поиск.", "При ошибке показать кнопку повтора и сохранить фильтры.", ""],
    ["Системный аналитик", "Ира, к пятнице опиши, какие поля доступны менеджеру и аудитору.", "Составить матрицу доступа к полям для менеджера и аудитора.", "Ира, до пятницы"]
  ],
  en: [
    ["Project manager", "Alex, send the rollout plan with the pilot date and risks by Thursday.", "Prepare the rollout plan with the pilot date and risks.", "Alex, by Thursday"],
    ["Backend", "Return 404 for another team’s request too. Don’t expose any customer data.", "Return 404 without customer data for another team’s request.", ""],
    ["Frontend", "If the request fails, keep the filters and let me retry the search.", "On error, keep the filters and offer a retry button.", ""],
    ["Systems analyst", "Ira, can you map the fields that managers and auditors can access by Friday?", "Create a field access matrix for managers and auditors.", "Ira, by Friday"]
  ]
};

function Example({ time }: { time: Clock }) {
  const { t, locale } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const roles = examples[locale];
  const [, text, task, details] = roles[index];
  return <>
    <Button size="compact" variant="text" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>{t("Пример без записи")}</Button>
    <dialog ref={dialog} className="example-dialog" aria-labelledby="example-title">
      <div className="settings-heading"><h2 id="example-title">{t("Из реплики в задачу")}</h2>
        <IconButton icon="close" aria-label={t("close")} onClick={() => dialog.current?.close()} /></div>
      <div className="example-body">
        <Select aria-label={t("Пример для роли")} value={String(index)} onChange={event => setIndex(Number(event.target.value))}>
          {roles.map(([role], i) => <option value={i} key={role}>{role}</option>)}
        </Select>
        <p>{t("Откройте время, чтобы сверить задачу с репликой. Пример не попадёт в историю.")}</p>
        <article className="recap-row" key={index}>
          <div className="recap-copy"><b>{t("Пример задачи")}</b><strong>{task}</strong>{details}</div>
          <ResultEvidence time={time} quotes={[{ id: "sample", startMs: 736000, source: "remote", text }]} />
        </article>
      </div>
      <div className="settings-actions"><Button onClick={() => dialog.current?.close()}>{t("Готово")}</Button></div>
    </dialog>
  </>;
}

export function Preparation({ workspace, sourceSelected, projectDisabled, openProject, openMaterials, time }: {
  workspace: WorkspaceSnapshot; sourceSelected: boolean; projectDisabled: boolean;
  openProject: () => void; openMaterials: () => void; time: Clock;
}) {
  const { t } = useI18n();
  const { context, project } = workspace;
  const [knowledge, setKnowledge] = useState<ProjectKnowledge | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setKnowledge(undefined);
    void window.callme.projectKnowledge().then(value => {
      if (current) setKnowledge(value);
    }).catch(() => { if (current) setKnowledge(null); });
    return () => { current = false; };
  }, [project?.id, context, retry]);
  const folder = knowledge?.folder;
  const warning = knowledge === null ? t("Не удалось проверить материалы") :
    folder?.paused ? "" : folder?.needsConfirmation ? t("Подтвердите папку") :
    folder && !folder.available ? t("Папка недоступна") :
    knowledge?.brief?.stale || folder?.copiesStale ? t("Обзор устарел") : "";
  const goal = context.goal.trim();
  return <section className="preparation">
    {!project && <h3>{sourceSelected ? t("Окно выбрано") : t("Выберите окно созвона и нажмите «Начать встречу».")}</h3>}
    {goal && <div className="recap-goal"><span>{t("Цель встречи")}</span><p>{goal}</p></div>}
    <div className="prep-controls">
      {!project && <Button size="compact" variant="quiet" icon="folder" disabled={projectDisabled} onClick={openProject}>{t("Выбрать проект")}</Button>}
      <Button size="compact" variant="quiet" icon={goal ? "file" : "plus"} onClick={openMaterials}>{goal ? t("Изменить цель") : t("Задать цель")}</Button>
      <Example time={time} />
    </div>
    <div className="prep-context" aria-live="polite">
      {knowledge === undefined ? <span>{t("Проверяем материалы…")}</span> : <>
        {folder && <span>{folder.paused ? t("Код отключён") : folder.name}</span>}
        {!!context.files.length && <span>{t("Документы ({count})", { count: context.files.length })}</span>}
        {!project && !folder && !context.files.length && !warning && <span>{t("Папка и документы необязательны.")}</span>}
        {warning && <><span className="prep-warning">{warning}. {t("Можно начать без кода.")}</span>
          <Button size="compact" variant="text" onClick={knowledge ? openMaterials : () => setRetry(n => n + 1)}>
            {knowledge ? t("Проверить материалы") : t("Загрузить снова")}
          </Button></>}
      </>}
    </div>
  </section>;
}