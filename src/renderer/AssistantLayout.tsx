import { useI18n } from "./i18n";
import { Button, Select } from "./ui";

const layouts = ["timeline", "side", "split"] as const;
export type Layout = typeof layouts[number];

export function AssistantLayout({ value, onChange, settings, disabled }: {
  value: Layout; onChange: (layout: Layout) => void; settings?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const label = t("Отображение помощника");
  const names = { timeline: t("В ленте"), side: t("Сбоку"), split: t("Классический") };
  const icons = { timeline: "timeline", side: "sidebar", split: "panels" } as const;
  if (!settings) return <Select className="layout-switch" icon={icons[value]} value={value}
    title={label + " — " + names[value]} aria-label={label}
    onChange={event => onChange(event.target.value as Layout)}>
    {layouts.map(id => <option key={id} value={id}>{names[id]}</option>)}
  </Select>;

  const help = {
    timeline: t("Ответы появляются под репликами в ленте."),
    side: t("Новый ответ рядом, предыдущие в ленте."),
    split: t("У заметок и вопросов отдельные поля ввода.")
  };
  return <div className="meeting-layout-setting" role="group" aria-labelledby="meeting-layout-label" aria-describedby="meeting-layout-help">
    <span id="meeting-layout-label">{label}</span>
    <div className="layout-choices">
      {layouts.map(id => <Button key={id} variant="quiet" icon={icons[id]} disabled={disabled}
        aria-pressed={value === id} onClick={() => onChange(id)}>{names[id]}</Button>)}
    </div>
    <p id="meeting-layout-help" className="settings-help">{help[value]}</p>
  </div>;
}
