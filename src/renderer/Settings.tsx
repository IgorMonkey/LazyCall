import { WeeklyReport } from "./WeeklyReport";
import { SupportReport } from "./SupportReport";
import { MeetingStorage } from "./MeetingStorage";
import { SpeechModels, useSpeechModels } from "./SpeechModels";
import { ApiSettings, settingsError } from "./ApiSettings";
import { AssistantLayout, type Layout } from "./AssistantLayout";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DEFAULT_APP_SETTINGS, type AgentModel, type AgentStatus, type AppSettings, type SettingsSnapshot, type WhisperStatus } from "../shared";
import { Button, Checkbox, Field, IconButton, Select } from "./ui";
import { CodexConnection } from "./CodexHandoff";
import { applyTheme } from "./theme";
import { Updates } from "./Updates";
import { CodexRuntime } from "./CodexRuntime";
import { useI18n } from "./i18n";
import "./settings.css";

const tabs = ["recording", "assistant", "data", "appearance", "updates"] as const;
type Tab = typeof tabs[number];
const effortLabel = (value: string, english: boolean) => ({ low: english ? "Low" : "Небольшое", medium: english ? "Medium" : "Среднее", high: english ? "High" : "Высокое", xhigh: english ? "Very high" : "Очень высокое", max: english ? "Maximum" : "Максимальное" }[value] || value);

export function Settings({ openMeetings, busy, status, agent, onSaved, layout, savedLayout, onLayoutChange }: {
  openMeetings?: () => void;
  layout: Layout; savedLayout: Layout; onLayoutChange: (layout: Layout, preview?: boolean) => void;
  busy: boolean; status: WhisperStatus; agent: AgentStatus; onSaved: (values: AppSettings) => void }) {
  const { locale, setPreference, t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  const [original, setOriginal] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  const [models, setModels] = useState<AgentModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");
  const [weekly, setWeekly] = useState<SettingsSnapshot["weekly"]>();
  const [apiKey, setApiKey] = useState("");
  const [directory, setDirectory] = useState("");
  const [tab, setTab] = useState<Tab>("recording");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const originalTheme = useRef(DEFAULT_APP_SETTINGS.theme);
  const originalLocale = useRef<AppSettings["locale"]>(DEFAULT_APP_SETTINGS.locale);
  const previewingTheme = useRef(false);
  const restoreTheme = () => { if (previewingTheme.current) applyTheme(originalTheme.current, true); setPreference(originalLocale.current); previewingTheme.current = false; };
  useEffect(() => () => restoreTheme(), []);
  const settingsChanged = !!apiKey || JSON.stringify(values) !== JSON.stringify(original);
  const dirty = loaded && (settingsChanged || layout !== savedLayout);
  const disabled = loading || saving || !loaded;
  const recognitionLocked = disabled || busy;
  const speech = useSpeechModels(loaded);
  const saveDisabled = disabled || !dirty || speech.pending ||
    (values.speechModel === "base" && original.speechModel !== "base" && speech.status?.state !== "installed");
  const availableModels = agent.state === "ready" && !modelsError ? models : [];
  const selectedModel = availableModels.find(model => model.id === values.model);
  const agentAction = async (action: "connect" | "login" | "logout") => {
    setAgentBusy(true); setError("");
    try {
      if (action === "login") await window.callme.agentLogin();
      else if (action === "logout") await window.callme.agentLogout();
      else { const result = await window.callme.agentConnect(); if (result.state === "login") await window.callme.agentLogin(); }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setAgentBusy(false); }
  };
  const attempt = useRef(0);
  const [modelRetry, setModelRetry] = useState(0);
  const cancel = () => {
    attempt.current++; setApiKey("");
    if (loaded) restoreTheme();
    onLayoutChange(savedLayout);
    setLoaded(false);
    dialog.current?.close();
  };
  const open = async (target: Tab = "recording") => {
    const id = ++attempt.current;
    setError(""); setModelsError(""); setModels([]); setLoaded(false); setLoading(true); setTab(target);
    if (!dialog.current?.open) dialog.current?.showModal();
    try {
      const snapshot = await window.callme.settings();
      if (id !== attempt.current) return;
      const next = { ...DEFAULT_APP_SETTINGS, ...snapshot.values };
      originalTheme.current = next.theme; originalLocale.current = next.locale;
      previewingTheme.current = false;
      setValues(next); setOriginal(next); setPreference(next.locale);
      setDirectory(snapshot.dataDirectory); setWeekly(snapshot.weekly); setLoaded(true);
    } catch {
      if (id === attempt.current) setError("Не удалось загрузить настройки.");
    } finally {
      if (id === attempt.current) setLoading(false);
    }
  };
  useEffect(() => {
    const openFromOnboarding = (event: Event) => {
      const detail = event instanceof CustomEvent ? event.detail as { tab?: Tab } : undefined;
      if (!dialog.current?.open) void open(detail?.tab);
    };
    window.addEventListener("callme:open-settings", openFromOnboarding);
    return () => window.removeEventListener("callme:open-settings", openFromOnboarding);
  }, []);
  useEffect(() => {
    if (!loaded || values.useApi || agent.api || tab !== "assistant" || agent.state !== "ready") { setModelsLoading(false); return; }
    let active = true;
    setModelsLoading(true); setModelsError(""); setModels([]);
    void window.callme.agentModels()
      .then(items => { if (active) setModels(items); })
      .catch(() => { if (active) setModelsError("Не удалось загрузить список моделей."); })
      .finally(() => { if (active) setModelsLoading(false); });
    return () => { active = false; };
  }, [loaded, tab, values.useApi, agent.api, agent.state, modelRetry]);
  const save = async () => {
    if (saveDisabled) return;
    setSaving(true); setError("");
    try {
      if (settingsChanged) {
        const savingValues = window.callme.saveSettings(values, apiKey || undefined);
        setApiKey("");
        const next = { ...DEFAULT_APP_SETTINGS, ...await savingValues };
        originalTheme.current = next.theme; originalLocale.current = next.locale;
        previewingTheme.current = false; setOriginal(next); setPreference(next.locale); onSaved(next);
      }
      onLayoutChange(layout);
      setLoaded(false);
      dialog.current?.close();
    } catch (e) {
      if (values.speechModel !== original.speechModel) speech.retry();
      setError(settingsError(e));
    }
    finally { setSaving(false); }
  };
  const changeModel = (id: string) => {
    const model = availableModels.find(value => value.id === id);
    setValues(old => ({ ...old, model: id, reasoningEffort: model?.defaultReasoningEffort || "default" }));
  };
  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, current: Tab) => {
    const index = tabs.indexOf(current);
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : event.key === "ArrowRight" || event.key === "ArrowDown" ? (index + 1) % tabs.length : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (index + tabs.length - 1) % tabs.length : -1;
    if (next < 0) return;
    event.preventDefault(); setTab(tabs[next]); document.getElementById("settings-tab-" + tabs[next])?.focus();
  };
  return <>
    <Button className="header-settings-trigger" variant="quiet" icon="settings" onClick={() => void open()} aria-label={t("settings")} aria-haspopup="dialog"><span className="header-action-label">{t("settings")}</span></Button>
    <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title" onCancel={event => { event.preventDefault(); if (!saving) cancel(); }}>
      <form className="settings-form" onSubmit={event => { event.preventDefault(); void save(); }}>
        <div className="settings-heading"><h2 id="settings-title">{t("settings")}</h2><IconButton icon="close" disabled={saving} onClick={cancel} aria-label={t("close")} /></div>
        <div className="settings-layout">
        <nav className="settings-tabs" role="tablist" aria-label={t("settings")} aria-orientation="vertical">
          {tabs.map(key => <Button key={key} id={"settings-tab-" + key} role="tab" aria-controls={"settings-panel-" + key}
            aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onKeyDown={event => moveTab(event, key)}
            className={tab === key ? "is-active" : ""} variant="quiet" type="button" onClick={() => setTab(key)}>{t(key)}</Button>)}
        </nav>
        <div className="settings-body" key={tab} aria-busy={loading || saving}>
          {loading && <div role="status" className="settings-group">
            <h3>{t("Загрузка…")}</h3>
            <div className="settings-card settings-loading" aria-hidden="true">
              <span />{tab !== "assistant" && <span />}
              {tab === "data" && <><span /><span /><span /></>}
              {tab === "appearance" && <div className="layout-choices"><span /><span /><span /></div>}
            </div>
            {(tab === "recording" || tab === "assistant") && <div aria-hidden="true" className="settings-card settings-loading"><span /><span /><span /></div>}
          </div>}
          {loaded && <>
          {tab === "updates" && <div id="settings-panel-updates" role="tabpanel" aria-labelledby="settings-tab-updates"><Updates busy={busy} /></div>}
          {tab === "recording" && <section id="settings-panel-recording" className="settings-group" role="tabpanel" aria-labelledby="settings-tab-recording"><SettingsPanelTitle title={t("recognition")} />
            <div className="settings-card"><Field id="stt-language" label={t("speechLanguage")} layout="inline"><Select id="stt-language" disabled={recognitionLocked} value={values.language} onChange={event => setValues({ ...values, language: event.target.value as AppSettings["language"] })}><option value="ru">{t("russian")}</option><option value="en">{t("english")}</option><option value="auto">{t("detectAutomatically")}</option></Select></Field>
            <Field id="stt-compute" label={t("processing")} layout="inline"><Select id="stt-compute" disabled={recognitionLocked} value={values.compute} onChange={event => setValues({ ...values, compute: event.target.value as AppSettings["compute"] })}><option value="auto">{t("automatic")}</option><option value="cpu">{t("cpuOnly")}</option></Select></Field></div>
            {busy && <p className="settings-notice">{t("Завершите встречу, чтобы изменить распознавание.")}</p>}
            <SpeechModels manager={speech} disabled={recognitionLocked} active={original.speechModel ?? "bundled"}
              selected={values.speechModel ?? "bundled"} onSelect={model => setValues(old => ({
                ...old, speechModel: model === (original.speechModel ?? "bundled") ? original.speechModel : model
              }))} />
            {status.state === "ready" && <dl className="settings-facts settings-card"><div><dt>{t("Движок")}</dt><dd>Whisper</dd></div><div><dt>{t("Устройство")}</dt><dd>{status.backend === "CUDA" ? t("Видеокарта NVIDIA") : t("Процессор")}</dd></div></dl>}
          </section>}
          {tab === "assistant" && <section id="settings-panel-assistant" className="settings-group" role="tabpanel" aria-labelledby="settings-tab-assistant"><SettingsPanelTitle title={t("assistant")} description={values.useApi && agent.api && !settingsChanged ? t(agent.label) : undefined} />
            <Field id="provider" label={t("Источник ответов")} layout="inline"><Select id="provider" value={values.useApi ? "api" : "codex"} disabled={disabled || agentBusy} onChange={event => {
              const api = event.target.value === "api";
              setError(""); setApiKey("");
              setValues({ ...values, useApi: api || undefined, api: api ? (values.api ?? { endpoint: "", model: "" }) : original.api });
            }}><option value="codex">Codex</option><option value="api">{t("Совместимый с OpenAI API")}</option></Select></Field>
            {values.useApi && values.api ? <>
              <ApiSettings profile={values.api} disabled={disabled} secret={apiKey} setSecret={setApiKey} onChange={api => { setError(""); setValues({ ...values, api }); }} />
              <Checkbox checked={values.enterToSend} disabled={disabled} onChange={event => setValues({ ...values, enterToSend: event.target.checked })}>{t("enterToSend")}</Checkbox>
            </> : agent.api ? <p className="settings-help">{t("Сохраните изменения, чтобы настроить Codex.")}</p> : <>
            <CodexRuntime busy={busy || agentBusy} agent={agent} accountAction={
              agent.state === "ready"
                ? <Button variant="quiet" size="compact" loading={agentBusy} onClick={() => void agentAction("logout")}>{t("signOut")}</Button>
                : <Button loading={agentBusy || agent.state === "connecting"} onClick={() => void agentAction(agent.state === "login" ? "login" : "connect")}>{t("signInChatGPT")}</Button>
            }>
            {agent.state === "ready" && <div className="settings-card"><Field id="agent-model" label={t("model")} layout="inline"><Select id="agent-model" disabled={disabled || modelsLoading || (!availableModels.length && !values.model)} value={values.model} onChange={event => changeModel(event.target.value)}><option value="">{t("default")}</option>{values.model && !selectedModel && <option value={values.model}>{values.model}</option>}{availableModels.map(model => <option value={model.id} key={model.id}>{model.name}</option>)}</Select></Field>
            {modelsLoading && <p className="settings-help" role="status">{t("Загрузка…")}</p>}
            {selectedModel && <p className="settings-help settings-field-help">{selectedModel.description}</p>}
            {modelsError && <div><p className="settings-error" role="alert">{t(modelsError)}</p><Button type="button" variant="text" onClick={() => setModelRetry(n => n + 1)}>{t("Загрузить снова")}</Button></div>}
            <Field id="agent-reasoning" label={t("reasoning")} layout="inline"><Select id="agent-reasoning" disabled={disabled || modelsLoading || !!modelsError || !selectedModel} value={values.reasoningEffort} onChange={event => setValues({ ...values, reasoningEffort: event.target.value })}><option value="default">{t("default")}</option>{!selectedModel && values.reasoningEffort !== "default" && <option value={values.reasoningEffort}>{effortLabel(values.reasoningEffort, locale === "en")}</option>}{selectedModel?.reasoningEfforts.map(effort => <option key={effort} value={effort}>{effortLabel(effort, locale === "en")}</option>)}</Select></Field></div>}
            </CodexRuntime>
            <div className="settings-card settings-toggles"><Checkbox checked={values.autoSummary} disabled={disabled} onChange={event => setValues({ ...values, autoSummary: event.target.checked })}>{t("autoSummary")}</Checkbox><Checkbox checked={values.autoHints} disabled={disabled} onChange={event => setValues({ ...values, autoHints: event.target.checked })}>{t("autoHints")}</Checkbox><Checkbox checked={values.screenContext} disabled={disabled} onChange={event => setValues({ ...values, screenContext: event.target.checked })}>{t("screenContext")}</Checkbox><Checkbox checked={values.enterToSend} disabled={disabled} onChange={event => setValues({ ...values, enterToSend: event.target.checked })}>{t("enterToSend")}</Checkbox></div>
            </>}
          </section>}
          {tab === "data" && <section id="settings-panel-data" className="settings-group settings-data" role="tabpanel" aria-labelledby="settings-tab-data"><SettingsPanelTitle title={t("Сохранённые встречи")} /><div className="settings-card">{loaded && <MeetingStorage />}<p className="settings-help settings-path" title={directory}>{directory || t("Загрузка…")}</p><div className="settings-runtime-actions">
            <Button icon="history" disabled={disabled || !openMeetings || dirty || speech.pending}
              onClick={() => { cancel(); openMeetings?.(); }}>{t("Открыть встречи")}</Button>
            <Button type="button" variant="quiet" icon="folder" disabled={!loaded || saving} onClick={() => { void window.callme.openDataFolder().catch(() => setError(t("Не удалось открыть папку встреч."))); }}>{t("Открыть папку")}</Button>
            </div>
            {dirty && <p className="settings-help">{t("Чтобы открыть встречи, сохраните или отмените изменения.")}</p>}
            {!dirty && !openMeetings && <p className="settings-help">{t("Завершите текущую операцию")}</p>}
          </div><CodexConnection />
            <SupportReport />
            <WeeklyReport snapshot={weekly} checked={values.weeklyReport === true} disabled={disabled} onChange={weeklyReport => setValues({ ...values, weeklyReport: weeklyReport || undefined })} />
          </section>}
          {tab === "appearance" && <section id="settings-panel-appearance" className="settings-group" role="tabpanel" aria-labelledby="settings-tab-appearance"><SettingsPanelTitle title={t("appearance")} />
          <div className="settings-card">
            <Field id="interface-locale" label={t("interfaceLanguage")} layout="inline"><Select id="interface-locale" disabled={disabled} value={values.locale} onChange={event => { const next = event.target.value as AppSettings["locale"]; setValues({ ...values, locale: next }); setPreference(next); }}><option value="system">{t("system")}</option><option value="ru">{t("russian")}</option><option value="en">{t("english")}</option></Select></Field>
            <Field id="theme" label={t("theme")} layout="inline"><Select id="theme" disabled={disabled} value={values.theme} onChange={event => { const theme = event.target.value as AppSettings["theme"]; previewingTheme.current = true; setValues({ ...values, theme }); applyTheme(theme); }}><option value="system">{t("system")}</option><option value="light">{t("light")}</option><option value="dark">{t("dark")}</option></Select></Field>
            <AssistantLayout settings value={layout} disabled={disabled} onChange={next => onLayoutChange(next, true)} />
          </div>
          <div className="settings-card settings-inline-block">
            <p className="settings-help">{t("compactHint")}</p>
            <Button type="button" disabled={disabled} onClick={() => { void window.callme.showCompact().catch(() => setError("Не удалось открыть компактное окно.")); }}>{t("openCompact")}</Button>
            <dl className="settings-shortcuts"><div><dt>Ctrl+Alt+Space</dt><dd>{t("showWindow")}</dd></div><div><dt>Ctrl+Alt+Enter</dt><dd>{t("answerDuringRecording")}</dd></div><div><dt>Escape</dt><dd>{t("hideMiniWindow")}</dd></div></dl>
          </div></section>}
          </>}
          {error && !loaded && <div className="settings-group"><p className="settings-error" role="alert">{t(error)}</p>
            <Button type="button" onClick={() => void open(tab)}>{t("Загрузить снова")}</Button></div>}
        </div>
        </div>
        <div className="settings-actions">{loaded && error && <p className="settings-error" role="alert">{t(error)}</p>}{tab === "updates" && !dirty ? <Button type="button" disabled={saving} onClick={cancel}>{t("close")}</Button> : <><Button type="button" disabled={saving} onClick={cancel}>{t("cancel")}</Button><Button type="submit" variant="primary" disabled={saveDisabled} loading={saving}>{saving ? t("saving") : t("save")}</Button></>}</div>
      </form>
    </dialog>
  </>;
}

function SettingsPanelTitle({ title, description }: { title: string; description?: string }) {
  return <header className="settings-panel-title"><h3>{title}</h3>{description && <p className="settings-help" role="status">{description}</p>}</header>;
}
