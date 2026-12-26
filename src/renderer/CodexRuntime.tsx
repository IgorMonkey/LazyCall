import { useEffect, useState, type ReactNode } from "react";
import type { AgentStatus, DesktopApi } from "../shared";
import { Button, Disclosure } from "./ui";
import { useI18n } from "./i18n";

export function CodexRuntime({ busy, agent, accountAction, children }: {
  busy: boolean; agent: AgentStatus; accountAction: ReactNode; children: ReactNode;
}) {
  const { locale, t } = useI18n();
  const en = locale === "en";
  const [runtime, setRuntime] = useState<Awaited<ReturnType<DesktopApi["codexRuntime"]>> | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    void window.callme.codexRuntime?.().then(value => { if (mounted) setRuntime(value); }).catch(() => { if (mounted) setError(en ? "Could not check Codex." : "Не удалось проверить Codex."); });
    return () => { mounted = false; };
  }, []);
  const supported = !!window.callme.codexRuntime;
  const action = async (run: () => ReturnType<DesktopApi["codexRuntime"]>) => {
    setWorking(true); setError("");
    try { setRuntime(await run()); }
    catch { setError(en ? "Could not connect Codex. Finish the recording and check the selected executable." : "Не удалось подключить Codex. Завершите запись и проверьте выбранный файл."); }
    finally { setWorking(false); }
  };
  if (supported && !runtime && !error) return <div className="settings-card settings-loading" role="status">
    <p className="settings-help">{en ? "Looking for Codex…" : "Проверяем Codex…"}</p><span aria-hidden="true" />
  </div>;
  const available = !supported || !!runtime?.executable;
  const controls = <>
    {runtime?.executable && <p className="settings-help settings-path" title={runtime.executable}>{runtime.executable}</p>}
    <div className="settings-runtime-actions">
      {runtime?.source === "missing" && <Button type="button" disabled={working} onClick={() => { void window.callme.installCodexInstructions().catch(() => setError(en ? "Could not open installation instructions." : "Не удалось открыть инструкцию установки.")); }}>{en ? "Install Codex" : "Установить Codex"}</Button>}
      <Button type="button" variant="secondary" disabled={busy || working} onClick={() => void action(() => window.callme.refreshCodexRuntime())}>{working ? (en ? "Checking…" : "Проверяем…") : (en ? "Find again" : "Найти снова")}</Button>
      <Button type="button" variant="quiet" disabled={busy || working} onClick={() => void action(() => window.callme.chooseCodexRuntime())}>{en ? "Choose codex.exe" : "Выбрать codex.exe"}</Button>
    </div>
    {busy && <p className="settings-help">{en ? "Finish the meeting before changing the CLI." : "Сменить CLI можно после завершения встречи."}</p>}
  </>;
  return <>
  <div className="settings-card settings-runtime">
    {available ? <>
      <p className="settings-help agent-data-notice">{t("Для подсказок Codex получает фрагменты встречи, заметки и нужные материалы. Кадр окна передаётся, если это включено. Расшифровка работает без входа.")}</p>
      <div className="settings-agent-actions">
        <strong role="status">{t(agent.label)}</strong>
        {accountAction}
      </div>
      {runtime && <Disclosure label={`${en ? "Codex found" : "Codex найден"}: ${runtime.version || "CLI"}`}>{controls}</Disclosure>}
    </> : <>
      {runtime && <>
        <strong role="status">{en ? "Codex CLI is not installed" : "Codex CLI не найден"}</strong>
        <p className="settings-help">{en ? "Transcription works without Codex. For suggestions, install the CLI and select Find again." : "Расшифровка работает без Codex. Для подсказок установите CLI и нажмите «Найти снова»."}</p>
      </>}
      {controls}
    </>}
    {error && <p className="settings-error" role="alert">{error}</p>}
  </div>
  {available && children}
  </>;
}
