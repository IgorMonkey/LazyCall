import { useState } from "react";
import { useI18n } from "./i18n";
import { Button } from "./ui";
import "./support-report.css";

export function SupportReport() {
  const { t } = useI18n();
  const [preview, setPreview] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "failed" | "copying" | "copied" | "copyFailed">("idle");
  const busy = state === "loading" || state === "copying";
  async function toggle() {
    if (preview) { setPreview(""); setState("idle"); return; }
    setState("loading");
    try { setPreview(await window.callme.supportReport()); setState("idle"); }
    catch { setState("failed"); }
  }
  async function copy() {
    setState("copying");
    try { await window.callme.copyText(preview); setState("copied"); }
    catch { setState("copyFailed"); }
  }
  return <section className="support-report" aria-labelledby="support-title">
    <header className="settings-panel-title"><h3 id="support-title">{t("Диагностика для поддержки")}</h3></header>
    <p className="settings-help">{t("Версии и состояние компонентов без содержимого встреч и личных данных. Отчёт остаётся на устройстве.")}</p>
    <div>
      <Button size="compact" disabled={busy} loading={state === "loading"} onClick={toggle}
        aria-expanded={!!preview} aria-controls="support-preview">
        {preview ? t("Скрыть отчёт") : t("Посмотреть отчёт")}
      </Button>
      {preview && <Button size="compact" variant="text" disabled={busy} loading={state === "copying"} onClick={copy}>{t("Скопировать отчёт")}</Button>}
      {state === "copied" && <span role="status">{t("Скопировано")}</span>}
    </div>
    {state === "failed" && <p role="alert">{t("Не удалось собрать отчёт. Попробуйте ещё раз.")}</p>}
    {state === "copyFailed" && <p role="alert">{t("Не удалось скопировать. Выделите текст отчёта вручную.")}</p>}
    <pre id="support-preview" hidden={!preview} tabIndex={0}>{preview}</pre>
  </section>;
}
