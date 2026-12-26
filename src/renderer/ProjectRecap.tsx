import { useEffect, useState } from "react";
import type { ProjectRecapItem } from "../shared";
import { useI18n } from "./i18n";
import { ResultEvidence, resultDetails } from "./ResultEvidence";
import { Button } from "./ui";
import "./project-recap.css";

const recapKey = (item: ProjectRecapItem) => item.sessionId + ":" + item.id;

// Keep the last action reversible, even if another meeting uses the same item ID.
function highlights(items: ProjectRecapItem[], lastChanged: string) {
  const decision = items.find(item => item.type === "decision");
  return items.filter(item => item === decision || (item.type !== "decision" && (!item.handled || recapKey(item) === lastChanged)));
}

export function ProjectRecap({ projectId, time, onOpen, onOverview, disabled }: {
  onOverview: () => void;
  onOpen: (sessionId: string, itemId: string) => void;
  disabled: boolean;
  projectId: string;
  time: (ms: number) => string;
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<ProjectRecapItem[] | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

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
    const key = recapKey(item);
    setSaving(key);
    setFailed("");
    try {
      const handled = !item.handled;
      await window.callme.setRecapHandled({
        projectId, sessionId: item.sessionId, itemId: item.id, revision: item.revision ?? 0, handled
      });
      setItems(items.map(entry => recapKey(entry) === key ? { ...entry, handled } : entry));
      setLastChanged(key);
    } catch { setFailed(key); }
    finally { setSaving(""); }
  }

  const labels = { decision: t("Решение"), task: t("Задача"), question: t("Открытый вопрос") };
  const visible = Array.isArray(items) ? highlights(items, lastChanged) : [];
  return <section className="project-recap" aria-labelledby="recap-heading">
    <div className="recap-heading"><h3 id="recap-heading">{t("С прошлых встреч")}</h3>
      {Array.isArray(items) && !!items.length && <Button variant="quiet" size="compact" disabled={disabled || !!saving} onClick={onOverview}>{t("Все итоги проекта")}</Button>}
    </div>
    {items === "loading" ? <div role="status" aria-label={t("Загружаем итоги прошлых встреч…")}>
      {[0, 1, 2].map(key => <div key={key} className="recap-row recap-placeholder" aria-hidden="true">
        <div className="recap-copy"><span /><strong /></div><span />
      </div>)}
    </div> : items === "error" ? <div role="status">
      <p>{t("Не удалось загрузить прошлые итоги. Можно начать встречу без них.")}</p>
      <Button size="compact" icon="refresh" onClick={reload}>{t("Загрузить снова")}</Button>
    </div> : items.length === 0 ? <p>{t("Здесь появятся подтверждённые итоги встреч проекта.")}</p> : <>
      {!visible.length && <p>{t("Нет открытых задач и вопросов.")}</p>}
      {visible.map(item => {
        const date = new Date(item.startedAt);
        const stamp = Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }) : t("Дата неизвестна");
        const label = !item.handled ? labels[item.type] : item.type === "task" ? t("Выполненная задача") : t("Закрытый вопрос");
        const action = item.type === "task" ? (item.handled ? t("Вернуть в работу") : t("Отметить выполненной")) :
          item.handled ? t("Открыть снова") : t("Закрыть вопрос");
        const key = recapKey(item);
        const meeting = item.title ? stamp + " — " + item.title : stamp;
        return <article className="recap-row" key={key}>
          <div className="recap-copy">
            <div className="recap-meta">
              <b aria-live="polite">{label}</b>
              <Button icon="history" size="compact" variant="quiet" disabled={disabled || !!saving}
                aria-label={t("Открыть встречу") + " — " + meeting} title={t("Открыть встречу")}
                onClick={() => onOpen(item.sessionId, item.id)}>{meeting}</Button>
            </div>
            <strong id={"recap-" + key}>{item.text}</strong>
            {resultDetails(item) && <span>{resultDetails(item)}</span>}
          </div>
          <ResultEvidence quotes={item.evidence} time={time}>
            {item.type !== "decision" && <Button size="compact" variant="quiet" aria-describedby={"recap-" + key}
              aria-disabled={!!saving} aria-busy={saving === key} onClick={() => toggle(item)}>
              {saving === key ? t("Сохраняем…") : action}
            </Button>}
          </ResultEvidence>
          {failed === key && <div role="alert">
            {t("Не удалось изменить статус. Обновите список и попробуйте ещё раз.")}
            <Button size="compact" variant="quiet" icon="refresh" onClick={reload}>{t("Обновить список")}</Button>
          </div>}
        </article>;
      })}

    </>}
  </section>;
}
