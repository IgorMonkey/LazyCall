import { useEffect, useState } from "react";
import type { MeetingStorageUsage } from "../shared";
import { useI18n } from "./i18n";
import { IconButton } from "./ui";
import "./meeting-storage.css";

function size(bytes: number, locale: string) {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"];
  let index = 0;
  while (bytes >= 1000 && index < units.length - 1) { bytes /= 1000; index++; }
  return new Intl.NumberFormat(locale, { style: "unit", unit: units[index], maximumFractionDigits: 1 }).format(bytes);
}

export function MeetingStorage() {
  const { t, locale } = useI18n();
  const [usage, setUsage] = useState<MeetingStorageUsage>();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    let active = true;
    void window.callme.meetingStorage().then(value => {
      if (active) { setUsage(value); setState("ready"); }
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, [state]);
  return <>
    <div className="meeting-storage">
      <div role="status" aria-busy={state === "loading"}>
        {usage && <>
          <strong>{t("storageTotal", { size: size(usage.journalBytes + usage.frameBytes, locale) })}</strong>
          <p className="settings-help">{t("storageBreakdown", { journals: size(usage.journalBytes, locale), frames: size(usage.frameBytes, locale) })}</p>
        </>}
        {!usage && state === "loading" && <><span>{t("storageLoading")}</span><span className="storage-placeholder" aria-hidden="true" /></>}
        {state === "error" && <p className="settings-error">{t("storageFailed")}</p>}
        {!!usage?.skipped && <p className="settings-help">{t("storageSkipped")}</p>}
      </div>
      <IconButton icon="refresh" loading={state === "loading"} aria-label={t("storageRefresh")} title={t("storageRefresh")} onClick={() => setState("loading")} />
    </div>
    <p className="settings-help">{t("storageHint")}</p>
  </>;
}
