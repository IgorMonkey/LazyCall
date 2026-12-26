import { useI18n } from "./i18n";
import { Button, Select } from "./ui";

const layouts = ["timeline", "side", "split"] as const;
export type Layout = typeof layouts[number];

function LayoutPreview({ layout }: { layout: Layout }) {
  const inline = layout === "timeline";
  const classic = layout === "split";
  return <svg className="layout-preview" viewBox="0 0 144 64" aria-hidden="true" fill="currentColor">
    <g opacity=".65">
      <circle cx="7" cy="8" r="3" />
      <rect x="15" y="6" width={inline ? 103 : 48} height="4" rx="2" />
      <rect x="15" y="14" width={inline ? 65 : 33} height="3" rx="1.5" />
      <circle cx="7" cy="40" r="3" />
      <rect x="15" y="38" width={inline ? 86 : 39} height="4" rx="2" />
      {!inline && <><circle cx="7" cy="26" r="3" /><rect x="15" y="24" width="46" height="4" rx="2" /></>}
    </g>
    <g fill="var(--accent)">
      {inline ? <>
        <rect x="14" y="21" width="112" height="12" rx="4" opacity=".19" />
        <path d="M21 27h77" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </> : <>
        <rect x={classic ? 74 : 81} y="4" width={classic ? 66 : 59} height={classic ? 40 : 31} rx="5" opacity=".19" />
        <path d="M89 12h42m-42 7h34m-34 7h22" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </>}
    </g>
    <g opacity=".32">
      <rect x="4" y="50" width={classic ? 65 : 136} height="11" rx="4" />
      {classic && <rect x="74" y="50" width="66" height="11" rx="4" />}
    </g>
    <rect x="126" y="53" width="10" height="5" rx="2" fill="var(--accent)" />
  </svg>;
}

export function AssistantLayout({ value, onChange, settings, disabled }: {
  value: Layout; onChange: (layout: Layout) => void; settings?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const label = t("Отображение помощника");
  const names = { timeline: t("Ответы в ленте"), side: t("Ответ сбоку"), split: t("Две панели") };
  const icons = { timeline: "timeline", side: "sidebar", split: "panels" } as const;
  const current = label + " — " + names[value];
  if (!settings) return <Select iconOnly className="layout-switch" icon={icons[value]} value={value}
    title={current} aria-label={current}
    onChange={event => onChange(event.target.value as Layout)}>
    {layouts.map(id => <option key={id} value={id}>{names[id]}</option>)}
  </Select>;

  const help = {
    timeline: t("Ответы появляются под репликами в ленте."),
    side: t("Последний ответ открывается в отдельной карточке, предыдущие остаются в ленте."),
    split: t("У заметок и вопросов отдельные поля ввода.")
  };
  return <div className="meeting-layout-setting" role="group" aria-labelledby="meeting-layout-label" aria-describedby="meeting-layout-help">
    <span id="meeting-layout-label">{label}</span>
    <div className="layout-choices">
      {layouts.map(id => <Button key={id} variant="quiet" disabled={disabled}
        aria-pressed={value === id} onClick={() => onChange(id)}>
        <LayoutPreview layout={id} />
        <span>{names[id]}</span>
      </Button>)}
    </div>
    <p id="meeting-layout-help" className="settings-help">{help[value]}</p>
  </div>;
}
