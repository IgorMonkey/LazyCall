import { ActionMenu } from "./ActionMenu";
import { useI18n } from "./i18n";

export function HeaderMore({ exportDisabled, onExport, onCompact, onHelp }: {
  exportDisabled: boolean; onExport: () => void; onCompact: () => void; onHelp: () => void;
}) {
  const { t } = useI18n();
  return <div className="header-more">
    <ActionMenu icon="more" label={t("Ещё")} menuLabel={t("Дополнительные действия")} triggerClass="header-more-trigger" showLabel
      actions={[
        { icon: "screen", label: t("Мини-окно"), shortcut: "Ctrl+Alt+Space", run: onCompact },
        { icon: "download", label: t("Экспорт встречи"), disabled: exportDisabled, run: onExport },
        { icon: "help", label: t("Как пользоваться"), run: onHelp }
      ]} />
  </div>;
}
