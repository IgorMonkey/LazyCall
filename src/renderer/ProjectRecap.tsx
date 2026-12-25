import { useEffect, useState } from "react";
import type { ProjectRecapItem } from "../shared";
import { useI18n } from "./i18n";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { Button } from "./ui";
import "./project-recap.css";

// Keep the latest of each kind visible even when one meeting had many tasks.
function highlights(items: ProjectRecapItem[]) {
  const seen = new Set<ProjectRecapItem["type"]>();
  return items.filter(item => {
    if (seen.has(item.type)) return false;
    seen.add(item.type);
    return true;
  });
}

export function ProjectRecap({ projectId, goal, time }: {
  projectId: string;
  goal: string;
  time: (ms: number) => string;
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<ProjectRecapItem[] | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let active = true;
    window.callme.projectRecap(projectId).then(recap => {
      if (active) setItems(recap.projectId === projectId ? recap.items : "error");
    }).catch(() => { if (active) setItems("error"); });
    return () => { active = false; };
  }, [projectId, attempt]);

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const visible = Array.isArray(items) ? highlights(items) : [];
  return <section className="project-recap" aria-labelledby="recap-heading">
    {goal.trim() && <div className="recap-goal"><span>{t("Цель встречи")}</span><p>{goal}</p></div>}
    <h3 id="recap-heading">{t("С прошлых встреч")}</h3>
    {items === "loading" ? <div role="status" aria-label={t("Загружаем итоги прошлых встреч…")}>
      {[0, 1, 2].map(key => <div key={key} className="recap-row recap-placeholder" aria-hidden="true"><span /><strong /></div>)}
    </div> : items === "error" ? <div role="status">
      <p>{t("Не удалось загрузить прошлые итоги. Можно начать встречу без них.")}</p>
      <Button size="compact" icon="refresh" onClick={() => { setItems("loading"); setAttempt(value => value + 1); }}>{t("Загрузить снова")}</Button>
    </div> : items.length === 0 ? <p>{t("Здесь появятся подтверждённые итоги встреч проекта.")}</p> : <>
      {(expanded ? items : visible).map(item => {
        const date = new Date(item.startedAt);
        const stamp = Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : t("Дата неизвестна");
        return <article className="recap-row" key={item.sessionId + ":" + item.id}>
          <div className="recap-copy">
            <div className="recap-meta"><b>{labels[item.type]}</b><span>{stamp}{item.title && " — " + item.title}</span></div>
            <strong>{item.text}</strong>
            {resultDetails(item) && <span>{resultDetails(item)}</span>}
          </div>
          <ResultEvidence quotes={item.evidence} time={time} />
        </article>;
      })}
      {items.length > visible.length && <Button size="compact" variant="quiet" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? t("Скрыть остальные") : t("Показать все пункты ({count})", { count: items.length })}
      </Button>}
    </>}
  </section>;
}
