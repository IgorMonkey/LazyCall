import type { SettingsSnapshot, WeeklyPayload } from "../shared";
import { useI18n } from "./i18n";
import { Checkbox, Disclosure } from "./ui";
import "./weekly-report.css";

const example: WeeklyPayload = {
  weekOf: "2026-01-05", launched: true, savedMeeting: true, secondMeeting: false, reviewed: true, taskExported: false
};

export function WeeklyReport({ snapshot, checked, onChange, disabled }: {
  snapshot: SettingsSnapshot["weekly"]; checked: boolean; onChange: (enabled: boolean) => void; disabled: boolean;
}) {
  const { t } = useI18n();
  if (!snapshot) return null;
  const { available, payload, storageError } = snapshot;
  return <section className="weekly-report" aria-labelledby="weekly-title">
    <header className="settings-panel-title"><h3 id="weekly-title">{t("Сводка за неделю")}</h3></header>
    <div className="settings-card">
      {available ? <Checkbox checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)}
        aria-describedby="weekly-scope weekly-consent">{t("Составлять сводку на этом компьютере")}</Checkbox>
        : <p className="settings-help">{t("В этой сборке или профиле сводка недоступна.")}</p>}
      <p className="settings-help" id="weekly-scope">{t("Сводка отмечает запуск приложения, первую и вторую сохранённые встречи, проверку итогов и перенос задачи. Без текста и записей.")}</p>
      <p className="settings-help">{t("Получателя нет. Сводки ни разу не отправлялись.")}</p>
      {available && <p className="settings-help" id="weekly-consent">{payload
        ? t("Чтобы удалить сводку, снимите флажок и сохраните настройки.")
        : t("Учёт начнётся после сохранения настроек. Прошлые встречи не учитываются.")}</p>}
      {storageError && <p className="settings-error" role="alert">{t("Ошибка при работе с файлом сводки. Некоторые действия могут отсутствовать после перезапуска.")}</p>}
      <Disclosure label={payload ? t("Данные за текущую неделю (JSON)") : t("Пример сводки (JSON)")}>
        <p className="settings-help">{t("Неделя начинается в понедельник по UTC. Каждое действие отмечается один раз.")}</p>
        <pre>{JSON.stringify(payload ?? example, null, 2)}</pre>
      </Disclosure>
    </div>
  </section>;
}
