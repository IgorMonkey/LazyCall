import { useEffect, useState } from "react";
import type { ProjectRecapItem } from "../shared";
import { useI18n } from "./i18n";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { Button } from "./ui";
import "./project-recap.css";

// Keep the last action reversible without hiding the next outstanding item.
function highlights(items: ProjectRecapItem[], lastChanged: string) {
  const seen = new Set<ProjectRecapItem["type"]>();
  return items.filter(item => {
    if (item.handled) return item.id === lastChanged;
    if (seen.has(item.type)) return false;
    seen.add(item.type);
    return true;
  });
}

export function ProjectRecap({ projectId, time }: {
  projectId: string;
  time: (ms: number) => string;
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<ProjectRecapItem[] | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState("");
  const [failed, setFailed] = useState("");
  const [lastChanged, setLastChanged] = useState("");
  useEffect(() => {
    let active = true;
    window.callme.projectRecap(projectId).then(recap => {
      if (active) setItems(recap.projectId === projectId ? recap.items : "error");
    }).catch(() => { if (active) setItems("error"); });
    return () => { active = false; };
  }, [projectId, attempt]);

  function reload() {
    setItems("loading");
    setFailed("");
    setLastChanged("");
    setAttempt(value => value + 1);
  }
  async function toggle(item: ProjectRecapItem) {
    if (saving || !Array.isArray(items)) return;
    setSaving(item.id);
    setFailed("");
    try {
      const handled = !item.handled;
      await window.callme.setRecapHandled({
        projectId, sessionId: item.sessionId, itemId: item.id, revision: item.revision ?? 0, handled
      });
      setItems(items.map(entry => entry.id === item.id ? { ...entry, handled } : entry));
      setLastChanged(item.id);
    } catch { setFailed(item.id); }
    finally { setSaving(""); }
  }

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const visible = Array.isArray(items) ? highlights(items, lastChanged) : [];
  return <section className="project-recap" aria-labelledby="recap-heading">
    <h3 id="recap-heading">{t("С прошлых встреч")}</h3>
    {items === "loading" ? <div role="status" aria-label={t("Загружаем итоги прошлых встреч…")}>
      {[0, 1, 2].map(key => <div key={key} className="recap-row recap-placeholder" aria-hidden="true">
        <div className="recap-copy"><span /><strong /></div><span />
      </div>)}
    </div> : items === "error" ? <div role="status">
      <p>{t("Не удалось загрузить прошлые итоги. Можно начать встречу без них.")}</p>
      <Button size="compact" icon="refresh" onClick={reload}>{t("Загрузить снова")}</Button>
    </div> : items.length === 0 ? <p>{t("Здесь появятся подтверждённые итоги встреч проекта.")}</p> : <>
      {!expanded && !visible.length && <p>{t("Нет открытых задач и вопросов.")}</p>}
      {(expanded ? items : visible).map(item => {
        const date = new Date(item.startedAt);
        const stamp = Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : t("Дата неизвестна");
        const label = !item.handled ? labels[item.type] : item.type === "task" ? t("Выполненная задача") : t("Закрытый вопрос");
        const action = item.type === "task" ? (item.handled ? t("Вернуть в работу") : t("Отметить выполненной")) :
          item.handled ? t("Открыть снова") : t("Закрыть вопрос");
        return <article className="recap-row" key={item.sessionId + ":" + item.id}>
          <div className="recap-copy">
            <div className="recap-meta"><b aria-live="polite">{label}</b><span>{stamp}{item.title && " — " + item.title}</span></div>
            <strong id={"recap-" + item.id}>{item.text}</strong>
            {resultDetails(item) && <span>{resultDetails(item)}</span>}
          </div>
          <ResultEvidence quotes={item.evidence} time={time}>
            {item.type !== "decision" && <Button size="compact" variant="quiet" aria-describedby={"recap-" + item.id}
              aria-disabled={!!saving} aria-busy={saving === item.id} onClick={() => toggle(item)}>
              {saving === item.id ? t("Сохраняем…") : action}
            </Button>}
          </ResultEvidence>
          {failed === item.id && <div role="alert">
            {t("Не удалось изменить статус. Обновите список и попробуйте ещё раз.")}
            <Button size="compact" variant="quiet" icon="refresh" onClick={reload}>{t("Обновить список")}</Button>
          </div>}
        </article>;
      })}
      {(expanded || items.length > visible.length) && <Button size="compact" variant="quiet" aria-expanded={expanded} disabled={!!saving}
        onClick={() => { setExpanded(!expanded); setLastChanged(""); }}>
        {expanded ? t("Скрыть остальные") : t("Показать все пункты ({count})", { count: items.length })}
      </Button>}
    </>}
  </section>;
}
