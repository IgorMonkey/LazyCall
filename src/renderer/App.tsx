import { useCallback, useEffect, useMemo, useLayoutEffect, useRef, useState } from "react";
import { DEFAULT_APP_SETTINGS, type AgentStatus, type AppSettings, type AssistantMessage, type HealthEvent, type MeetingResults, type MeetingSnapshot, type TranscriptLine, type WhisperStatus, type WindowSource, type WorkspaceSnapshot } from "../shared";
import { Meter, SoundCheck } from "./SoundCheck";
import { Capture } from "./capture";
import { Settings } from "./Settings";
import { Button, FollowLatest, Field, Icon, IconButton, Select, TextArea } from "./ui";
import { Assistant } from "./Assistant";
import { PinnedReply } from "./PinnedReply";
import { Materials } from "./Materials";
import { MeetingReview } from "./MeetingReview";
import { Meetings } from "./Meetings";
import { Preparation } from "./Preparation";
import { ProjectRecap } from "./ProjectRecap";
import { Projects } from "./Projects";
import { Results } from "./Results";
import { useTranscriptFollow } from "./useTranscriptFollow";
import { CodexHandoff } from "./CodexHandoff";
import { cachedTheme, useTheme } from "./theme";
import { TranscriptEditor } from "./TranscriptEditor";
import { useI18n } from "./i18n";
import { TranscriptRows } from "./TranscriptRows";
import { Onboarding, ONBOARDING_DISMISSED_KEY } from "./Onboarding";
import { BrandMark, BrandWordmark } from "./BrandMark";
import { HeaderMore } from "./HeaderMore";

const time = (ms: number) => String(Math.floor(ms / 60000)).padStart(2, "0") + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function whisperStatusLabel(status: WhisperStatus, t: (key: string) => string) {
  const known: Record<string, string> = {
    "Проверяем Whisper…": "Проверяем Whisper…",
    "Проверяем локальную модель…": "Проверяем локальную модель…",
    "Модель не найдена. Переустановите LazyCall или повторите загрузку компонентов.": "Модель не найдена. Переустановите LazyCall или повторите загрузку компонентов.",
    "Модель ещё не установлена. Запусти yarn setup:whisper.": "Модель ещё не установлена. Запусти yarn setup:whisper.",
    "Загружаем Whisper на видеокарте…": "Загружаем Whisper на видеокарте…",
    "Загружаем Whisper на процессоре…": "Загружаем Whisper на процессоре…",
    "Локальное распознавание готово. Используется видеокарта.": "Локальное распознавание готово. Используется видеокарта.",
    "Локальное распознавание готово. Используется процессор.": "Локальное распознавание готово. Используется процессор."
  };
  return known[status.label] ? t(known[status.label]) : status.label;
}

const layoutKey = "lazycall.meeting-layout";

function initialTimeline() {
  try {
    const saved = localStorage.getItem(layoutKey);
    return saved ? saved === "timeline" : !localStorage.getItem(ONBOARDING_DISMISSED_KEY);
  } catch { return false; }
}

export function App() {
  const [savedTimeline, setSavedTimeline] = useState(initialTimeline);
  const [previewTimeline, setPreviewTimeline] = useState<boolean>();
  const timeline = previewTimeline ?? savedTimeline;
  useEffect(() => {
    try { localStorage.setItem(layoutKey, savedTimeline ? "timeline" : "split"); }
    catch { /* The view can still be changed for this session. */ }
  }, [savedTimeline]);
  const headerActions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleHints = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") {
        headerActions.current?.toggleAttribute("data-hints-dismissed", event.key === "Escape");
      }
    };
    document.addEventListener("keydown", handleHints, true);
    return () => document.removeEventListener("keydown", handleHints, true);
  }, []);
  const [onboardingRequest, setOnboardingRequest] = useState(0);
  const { locale, setPreference: setLocalePreference, t } = useI18n();
  const [sources, setSources] = useState<WindowSource[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [micId, setMicId] = useState("");
  const [microphoneChecking, setMicrophoneChecking] = useState(false);
  const microphoneCheckPending = useRef(false);
  const microphoneRefreshNeeded = useRef(true);
  const [status, setStatus] = useState<WhisperStatus>({ state: "loading", label: "Проверяем Whisper…", backend: null });
  const [phase, setPhase] = useState<"idle" | "starting" | "live" | "paused" | "stopping" | "done">("idle");
  const [pauseChanging, setPauseChanging] = useState(false);
  const [editingLine, setEditingLine] = useState<TranscriptLine | null>(null);
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [note, setNote] = useState("");
  const [levels, setLevels] = useState({ self: 0, remote: 0 });
  const [preview, setPreview] = useState("");
  const [frameAt, setFrameAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [messages, setMessages] = useState<HealthEvent[]>([]);
  const [hasSession, setHasSession] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [noteState, setNoteState] = useState<"draft" | "saving" | "saved" | "error">("draft");
  const [preferences, setPreferences] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS, theme: cachedTheme() });
  useTheme(preferences.theme);
  const [agent, setAgent] = useState<AgentStatus>({ state: "disconnected", label: "Помощник не подключён" });
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([]);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [loadingMeeting, setLoadingMeeting] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("");
  const projectTrigger = useRef<HTMLButtonElement>(null);
  const materialsTrigger = useRef<HTMLButtonElement>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot>({ project: null, context: { goal: "", files: [] } });
  const preparing = phase === "idle" && !lines.length;
  const readingRecap = preparing && (!timeline || !assistantMessages.length);
  const { viewport: transcript, body: transcriptBody, awayFromBottom, followLatest, jumpTo: jumpToEvidence, onScroll: onTranscriptScroll } = useTranscriptFollow(lines, !readingRecap);
  useLayoutEffect(() => {
    if (readingRecap && transcript.current) transcript.current.scrollTop = 0;
  }, [readingRecap, workspace.project?.id, sessionEpoch, transcript]);
  const [results, setResults] = useState<MeetingResults>({ sessionId: "", revision: 0, items: [] });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [startedAt, setStartedAt] = useState("");
  const [resultsOpen, setResultsOpen] = useState(0);
  const [autoSummaryPending, setAutoSummaryPending] = useState(false);
  const [completionSaved, setCompletionSaved] = useState(false);
  const noteEpoch = useRef(0);
  const noteSaved = useRef("");
  const latestNote = useRef(note);
  latestNote.current = note;
  // Only inactive, unsaved drafts live here. Session notes belong to the journal.
  const parkedNotes = useRef(new Map<string | null, string>());
  const sessionId = useRef("");
  const capture = useRef<Capture | null>(null);
  const anchor = useRef(0);
  const stopRef = useRef<() => Promise<void>>(async () => {});
  const stopInProgress = useRef(false);
  const autoSummaryAttempted = useRef(false);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const inCall = phase === "live" || phase === "paused";
  const recording = inCall || phase === "starting";
  const disabled = recording || phase === "stopping" || loadingMeeting;

  const report = useCallback((message: string, severity: "info" | "error" = "error") => {
    setMessages(old => [...old.slice(-3), { message, severity }]);
  }, []);
  const updateMicrophones = (devices: MediaDeviceInfo[]) => {
    const available = devices.filter(device => device.kind === "audioinput" && device.deviceId && device.label);
    // Outside a recording, Chromium redacts labels again after the probe ends.
    // Keep the successfully discovered list until another explicit probe refreshes it.
    if (available.length) {
      setMicrophones(available);
      setMicId(old => !old || available.some(device => device.deviceId === old) ? old : "");
    }
  };
  const discoverMicrophones = async () => {
    if (disabled || microphoneCheckPending.current || !microphoneRefreshNeeded.current) return;
    microphoneCheckPending.current = true; setMicrophoneChecking(true);
    let token: string | undefined, stream: MediaStream | undefined, expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      token = await window.callme.prepareMicrophone();
      const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { expired = true; reject(new Error("Проверка микрофона заняла слишком много времени. Попробуйте ещё раз.")); }, 8000); });
      const acquisition = navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(value => {
        if (expired) { value.getTracks().forEach(track => track.stop()); throw new Error("Проверка микрофона завершена."); }
        return value;
      });
      stream = await Promise.race([acquisition, timeout]);
      const devices = await Promise.race([navigator.mediaDevices.enumerateDevices(), timeout]);
      updateMicrophones(devices);
      microphoneRefreshNeeded.current = false;
    } catch (error) {
      report(error instanceof DOMException ? (error.name === "NotAllowedError" ? "Разрешите доступ к микрофону в настройках Windows и попробуйте ещё раз." :
        error.name === "NotFoundError" ? "Не найден микрофон. Подключите устройство и попробуйте ещё раз." : "Не удалось проверить микрофоны. Проверьте подключение устройства и повторите попытку.") : error instanceof Error ? error.message : String(error));
    } finally {
      expired = true; clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (token) await window.callme.finishMicrophone(token).catch(() => {});
      microphoneCheckPending.current = false; setMicrophoneChecking(false);
    }
  };
  const refresh = async () => {
    microphoneRefreshNeeded.current = true;
    setRefreshing(true);
    try {
      const windows = await window.callme.windows();
      setSources(windows);
      setSourceId(old => windows.some(s => s.id === old) ? old : "");
    } catch (e) { report(String(e)); }
    finally { setRefreshing(false); }
    // Device enumeration can wait for an active document. It must not hide the window list.
    void navigator.mediaDevices.enumerateDevices().then(updateMicrophones).catch(() => {});
  };
  useEffect(() => {
    void refresh();
    void window.callme.whisperStatus().then(setStatus);
    void window.callme.settings().then(snapshot => { const next = { ...DEFAULT_APP_SETTINGS, ...snapshot.values }; setPreferences(next); setLocalePreference(next.locale); }).catch(() => report("Не удалось прочитать настройки."));
    void window.callme.agentStatus().then(setAgent).catch(() => {});
    void window.callme.agentMessages().then(setAssistantMessages).catch(() => {});
    void window.callme.workspace().then(setWorkspace).catch(() => {});
    void window.callme.meetingResults().then(setResults).catch(() => {});
    const off = [
      window.callme.onStatus(setStatus),
      window.callme.onTranscript(line => {
        const next = [...linesRef.current, line].sort((a, b) => a.startMs - b.startMs);
        linesRef.current = next;
        setLines(next);
      }),
      window.callme.onHealth(event => setMessages(old => [...old.slice(-3), event])),
      window.callme.onCaptureStop(() => void stopRef.current())
      ,window.callme.onTranscriptEdited(value => {
        if (value.sessionId !== sessionId.current) return;
        const next = linesRef.current.map(line => line.id === value.line.id ? value.line : line);
        linesRef.current = next; setLines(next); setResults(value.results);
      })
      ,window.callme.onAgentStatus(setAgent)
      ,window.callme.onAssistantMessage(message => setAssistantMessages(old => {
        const found = old.findIndex(item => item.id === message.id);
        return found < 0 ? [...old, message] : old.map(item => item.id === message.id ? message : item);
      }))
      ,window.callme.onMeetingResults(value => {
        if (!value.sessionId || !sessionId.current || value.sessionId === sessionId.current) setResults(value);
      })
    ];
    const onDeviceChange = () => { microphoneRefreshNeeded.current = true; void navigator.mediaDevices.enumerateDevices().then(updateMicrophones).catch(() => {}); };
    navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
    return () => { off.forEach(fn => fn()); navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange); };
  }, []);
  useEffect(() => {
    if (!autoSummaryPending || autoSummaryAttempted.current) return;
    if (agent.state !== "ready") { setAutoSummaryPending(false); return; }
    if (!lines.length || assistantMessages.some(message => message.state === "streaming")) return;
    autoSummaryAttempted.current = true;
    setAutoSummaryPending(false);
    void generateResults().catch(error => report(error instanceof Error ? error.message : String(error)));
  }, [autoSummaryPending, agent.state, lines.length, assistantMessages]);
  useEffect(() => {
    if (phase !== "live" && phase !== "paused") return;
    const timer = setInterval(() => setElapsed(performance.now() - anchor.current), 250);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (!hasSession) { setNoteState("draft"); return; }
    if (loadingMeeting || phase === "starting" || phase === "stopping") return;
    if (note === noteSaved.current) { setNoteState("saved"); return; }
    let current = true;
    const epoch = noteEpoch.current;
    const targetSession = sessionId.current;
    setNoteState("saving");
    const timer = setTimeout(() => {
      if (epoch !== noteEpoch.current) return;
      void window.callme.note(note, targetSession).then(() => { if (current) { noteSaved.current = note; setNoteState("saved"); } })
        .catch(e => { if (current) { setNoteState("error"); report(String(e)); } });
    }, 450);
    return () => { current = false; clearTimeout(timer); };
  }, [note, hasSession, sessionEpoch, loadingMeeting, phase]);

  const start = async () => {
    if (disabled || microphoneCheckPending.current || !sourceId) return;
    noteEpoch.current++;
    autoSummaryAttempted.current = false; setAutoSummaryPending(false);
    setSessionEpoch(old => old + 1);
    setPhase("starting"); setMessages([]); setPreview(""); setFrameAt(null);
    setCompletionSaved(false);
    setInterrupted(false);
    try {
      await window.callme.selectWindow(sourceId);
      const started = await window.callme.start();
      sessionId.current = started.sessionId;
      setStartedAt(started.startedAt);
      setResults(started.results);
      const preparedNote = phase === "done" ? "" : note;
      await window.callme.note(preparedNote, sessionId.current);
      noteSaved.current = preparedNote; noteEpoch.current++;
      setLines([]); linesRef.current = []; setAssistantMessages([]); setNote(preparedNote); setHasSession(true); setElapsed(0); followLatest(); setMeetingTitle("");
      anchor.current = performance.now();
      const instance = new Capture({
        level(source, value) { setLevels(old => ({ ...old, [source]: value })); },
        frame(dataUrl, atMs) {
          setPreview(dataUrl); setFrameAt(atMs);
          window.callme.frame(dataUrl, atMs);
        },
        problem(message, severity) { window.callme.health(message, severity); }
      });
      capture.current = instance;
      await instance.start(micId);
      setPhase("live");
    } catch (e) {
      await capture.current?.stop();
      capture.current = null;
      await window.callme.stop().catch(() => {});
      setPhase("idle"); setLevels({ self: 0, remote: 0 });
      setSessionEpoch(old => old + 1);
      report(e instanceof Error ? e.message : String(e));
    }
  };
  const stop = async () => {
    if (stopInProgress.current || phase === "stopping") return;
    stopInProgress.current = true;
    setPhase("stopping");
    let failure: unknown;
    try { await capture.current?.stop(); } catch (error) { failure = error; }
    capture.current = null;
    setLevels({ self: 0, remote: 0 });
    try { await window.callme.note(note, sessionId.current); } catch (error) { failure ||= error; }
    // A note-write failure must never leave native capture acceptance running.
    try { await window.callme.stop(); } catch (error) { failure ||= error; }
    setReviewOpen(!failure);
    setCompletionSaved(!failure); setPhase("done");
    if (failure) report(failure instanceof Error ? failure.message : String(failure));
    else if (preferences.autoSummary && agent.state === "ready" && linesRef.current.length && !autoSummaryAttempted.current) setAutoSummaryPending(true);
    stopInProgress.current = false;
  };
  stopRef.current = stop;
  const togglePause = async () => {
    const instance = capture.current;
    if (!instance || pauseChanging || (phase !== "live" && phase !== "paused")) return;
    setPauseChanging(true);
    try {
      if (phase === "live") {
        await instance.pause();
        setPhase("paused"); setLevels({ self: 0, remote: 0 }); setPreview(""); setFrameAt(null);
        await window.callme.setCapturePaused(true);
      } else {
        await window.callme.setCapturePaused(false);
        try { await instance.resume(); setPhase("live"); }
        catch (error) { await window.callme.setCapturePaused(true).catch(() => {}); throw error; }
      }
    } catch (error) {
      if (instance.isPaused()) { setPhase("paused"); setLevels({ self: 0, remote: 0 }); await window.callme.setCapturePaused(true).catch(() => {}); }
      report(error instanceof Error ? error.message : String(error));
    }
    finally { setPauseChanging(false); }
  };
  const switchWithNote = async <T,>(transition: () => Promise<T>) => {
    if (hasSession && note !== noteSaved.current) await window.callme.note(note, sessionId.current);
    const next = await transition();
    if (!hasSession && note) parkedNotes.current.set(workspace.project?.id ?? null, note);
    return next;
  };
  const loadMeeting = async (id: string) => {
    if (disabled) return;
    noteEpoch.current++; autoSummaryAttempted.current = false; setAutoSummaryPending(false); setLoadingMeeting(true); setEditingLine(null);
    try {
      const snapshot: MeetingSnapshot = await switchWithNote(() => window.callme.openMeeting(id));
      sessionId.current = snapshot.meeting.id;
      noteSaved.current = snapshot.note;
      // Reset the local review before displaying data from another journal.
      setSessionEpoch(old => old + 1);
      const ordered = [...snapshot.lines].sort((a, b) => a.startMs - b.startMs);
      setLines(ordered); setNote(snapshot.note); setAssistantMessages(snapshot.messages);
      setResults(snapshot.results || await window.callme.meetingResults());
      setWorkspace(await window.callme.workspace()); setHasSession(true); setPhase("done"); setMeetingTitle(snapshot.meeting.title);
      setCompletionSaved(true);
      setStartedAt(snapshot.meeting.startedAt);
      setInterrupted(snapshot.meeting.interrupted);
      setPreview(""); setSourceId(""); setFrameAt(null); setElapsed(ordered.at(-1)?.endMs || 0);
      followLatest();
    } catch (e) { report(e instanceof Error ? e.message : String(e)); throw e; }
    finally { setLoadingMeeting(false); }
  };
  const openHistory = async (id: string, review: boolean) => {
    if (disabled) return;
    if (phase !== "done" || id !== sessionId.current) await loadMeeting(id);
    setReviewOpen(review);
  };
  const selectProject = async (id: string | null) => {
    setEditingLine(null);
    noteEpoch.current++;
    autoSummaryAttempted.current = false; setAutoSummaryPending(false);
    const next = await switchWithNote(() => window.callme.selectProject(id));
    const key = next.project?.id ?? null;
    const draft = parkedNotes.current.get(key) ?? "";
    parkedNotes.current.delete(key);
    noteSaved.current = ""; sessionId.current = "";
    setWorkspace(next); setLines([]); linesRef.current = []; setNote(draft); setAssistantMessages([]); setResults({ sessionId: "", revision: 0, items: [] });
    setHasSession(false); setMeetingTitle(""); setPreview(""); setFrameAt(null); setElapsed(0); setPhase("idle"); followLatest(); setSessionEpoch(old => old + 1);
  };
  const generateResults = async () => {
    const result = await window.callme.agentAsk({ text: locale === "en" ? "Summarize the recording: topics, decisions, tasks and unresolved questions, if any. Do not invent owners, deadlines or evidence." : "Кратко подведи итоги записи: о чём говорили, решения, задачи и открытые вопросы, если они были. Не выдумывай исполнителей, сроки или источники.", mode: "summary", webSearch: false, note });
    sessionId.current = result.sessionId; noteSaved.current = note; setHasSession(true);
  };
  const saveResults = useCallback(async (value: MeetingResults) => {
    const origin = sessionId.current;
    const saved = await window.callme.saveMeetingResults(value);
    if (origin !== sessionId.current) return saved;
    if (saved.sessionId && saved.sessionId !== sessionId.current) {
      const draft = latestNote.current;
      await window.callme.note(draft, saved.sessionId);
      sessionId.current = saved.sessionId; noteSaved.current = draft; setHasSession(true); setSessionEpoch(old => old + 1);
    }
    setResults(saved); return saved;
  }, []);
  const openResults = useCallback(() => setResultsOpen(old => old + 1), []);
  const addNote = useCallback((text: string) => {
    const draft = latestNote.current;
    const combined = draft.trim() ? draft.trimEnd() + "\n\n" + text : text;
    if (combined.length > 100000) { report("В заметках недостаточно места для этого ответа."); return; }
    setNote(combined); report("Добавлено в заметки.", "info");
  }, [report]);
  const latestRemote = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].source === "remote") return lines[i];
  }, [lines]);
  const [pin, setPin] = useState<{ epoch: number; id: string }>();
  const pinReply = useCallback((id: string) => setPin({ epoch: sessionEpoch, id }), [sessionEpoch]);
  const pinned = useMemo(() => timeline && pin?.epoch === sessionEpoch
    ? assistantMessages.find(message => message.id === pin.id) : undefined, [timeline, assistantMessages, pin, sessionEpoch]);
  const pinnedSource = useMemo(() => pinned?.replyToLineId
    ? lines.find(line => line.id === pinned.replyToLineId) : undefined, [pinned?.replyToLineId, lines]);
  const returnReply = () => {
    if (!pinned) return;
    setPin(undefined);
    requestAnimationFrame(() => transcript.current?.querySelector<HTMLButtonElement>(
      `[data-reply-id="${CSS.escape(pinned.id)}"] .pin-reply`)?.focus());
  };
  const visibleTop = (area: HTMLElement) => area.getBoundingClientRect().top + (parseFloat(getComputedStyle(area).scrollPaddingTop) || 0);
  const readingPosition = useRef<{ id: string; top: number } | null>(null);
  const changeLayout = (next: boolean, preview = false) => {
    setPreviewTimeline(preview ? next : undefined);
    if (!preview) setSavedTimeline(next);
    if (timeline === next) return;
    const area = transcript.current;
    if (area && awayFromBottom) {
      const top = visibleTop(area);
      const visible = Array.from(area.querySelectorAll<HTMLElement>("[data-line-id]")).find(row => row.getBoundingClientRect().bottom > top);
      if (visible) readingPosition.current = { id: visible.dataset.lineId!, top: visible.getBoundingClientRect().top - top };
    }
  };
  useLayoutEffect(() => {
    const position = readingPosition.current, area = transcript.current;
    readingPosition.current = null;
    if (!area || !position) return;
    const row = area.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(position.id)}"]`);
    if (row) area.scrollTop += row.getBoundingClientRect().top - visibleTop(area) - position.top;
  }, [timeline, transcript]);
  const summary = phase === "done" ? [...assistantMessages].reverse().find(message => message.role === "assistant" && message.kind === "summary") : undefined;
  const projectDisabled = disabled || assistantMessages.some(message => message.state === "streaming");
  const postActionBusy = autoSummaryPending || assistantMessages.some(message => message.state === "streaming");
  const source = sources.find(s => s.id === sourceId);
  const activeMic = microphones.find(device => device.deviceId === micId)?.label || t("По умолчанию");
  const message = messages.at(-1);
  const meetingLabel = phase === "live" ? t("Идёт встреча") : phase === "paused" ? t("Запись на паузе") : phase === "done" ? t("Встреча завершена") :
    phase === "starting" ? t("Подключение") : phase === "stopping" ? t(status.pending ? "Обрабатываем последние фразы…" : "Завершение встречи") : t("Новая встреча");
  const headerStatus = loadingMeeting ? t("Открываем встречу…") : meetingTitle || (phase !== "idle" && phase !== "done" ? meetingLabel : "");

  const readyLabel = status.state === "ready" ? t("Распознавание готово") : status.state === "loading" ? t("Загружаем распознавание…") :
    status.state === "missing" ? t("Модель не установлена") : t("Распознавание недоступно");
  const noteLabel = noteState === "saving" ? t("Сохраняем…") : noteState === "saved" ? t("Сохранено") :
    noteState === "error" ? t("Не сохранено") : note ? t("Черновик") : "";
  const noteField = <TextArea aria-label={t("Заметки")} placeholder={t("Записать важное…")} rows={timeline ? 1 : 2} value={note} onChange={event => setNote(event.target.value)} maxLength={100000} spellCheck />;
  const noteStatus = <span className={"secondary-label note-state " + noteState}>{noteLabel}</span>;
  const meters = (
    <div className="audio-status">
      <Meter name={t("Вы")} title={inCall ? t("Микрофон") + " — " + activeMic : t("Звук вашего микрофона")} value={levels.self} active={phase === "live"} />
      <Meter name={t("Собеседники")} title={t("Системный звук всех приложений на выбранном выходе")} value={levels.remote} active={phase === "live"} />
      {phase === "idle" && <SoundCheck micId={micId} sourceId={sourceId} disabled={!sourceId || disabled || microphoneChecking || refreshing} />}
      {inCall && <div className="capture-controls">
        {!!status.pending && <span className={"capture-progress " + (status.oldestQueuedAt && Date.now() - status.oldestQueuedAt > 12000 ? "is-delayed" : "")} role="status">{status.oldestQueuedAt && Date.now() - status.oldestQueuedAt > 12000 ? t("Распознавание отстаёт") : t("Распознаём речь")}{status.pending > 1 ? ` (${status.pending})` : ""}</span>}
        {phase === "paused" && <span className="capture-progress" role="status">{t("Звук и кадры не поступают")}</span>}
      </div>}
    </div>
  );
  const exportMeeting = () => void window.callme.export().then(ok => {
    if (ok) report("Расшифровка и заметки сохранены в файл.", "info");
  }).catch(e => report(String(e)));
  const prepareCodexTransfer = async () => {
    if (hasSession && note !== noteSaved.current) {
      await window.callme.note(note, sessionId.current);
      noteSaved.current = note;
    }
  };
  const startFresh = () => void selectProject(workspace.project?.id || null).catch(error => report(String(error)));

  const completion = phase === "done" && <section className={"post-recording" + (reviewOpen ? " reviewing" : "")} aria-label={t("Завершённая запись")}>
    <div className="completion-status">
      <Icon name={interrupted || !completionSaved ? "warning" : "check"} />
      <strong>{interrupted ? t("Запись прервана") : completionSaved ? t("Встреча сохранена") : t("Запись завершена с ошибкой")}</strong>
      <span>{t("Длительность {time}", { time: time(elapsed) })}</span>
    </div>
    <div className="done-actions">
      <Button icon={reviewOpen ? "history" : undefined} variant={reviewOpen ? "quiet" : "primary"} onClick={() => setReviewOpen(!reviewOpen)}>{reviewOpen ? t("К записи") : t("Разобрать встречу")}</Button>
      {!reviewOpen && <>
        <Button onClick={() => setResultsOpen(old => old + 1)}>{autoSummaryPending || summary?.state === "streaming" ? t("Составляем итоги…") : t("Итоги встречи")}</Button>
        <CodexHandoff onReview={() => setReviewOpen(true)} disabled={postActionBusy} beforeTransfer={prepareCodexTransfer} onNotice={message => report(message, "info")} />
      </>}
      <Button variant={reviewOpen ? "secondary" : "quiet"} icon="plus" disabled={postActionBusy} title={postActionBusy ? t("Дождитесь ответа или остановите его") : t("Подготовить новую встречу")} onClick={startFresh}>{t("Новая встреча")}</Button>
    </div>
  </section>;

  return <div className="app" data-testid="stt-status" data-state={status.state}>
    <header className={"app-header" + (headerStatus ? " has-meeting-heading" : "")}>
      <div className="brand" aria-label="LazyCall">
        <BrandMark />
        <h1 aria-label="LazyCall"><BrandWordmark /></h1>
      </div>
      {headerStatus && <div className="meeting-heading" title={headerStatus} role="status">{headerStatus}</div>}
      <div className="header-actions" ref={headerActions} onPointerOver={event => event.currentTarget.removeAttribute("data-hints-dismissed")}>
        <Projects trigger={projectTrigger} workspace={workspace} disabled={projectDisabled} onSelected={selectProject} onUpdated={async () => setWorkspace(await window.callme.workspace())} />
        <Meetings disabled={disabled} onOpen={openHistory} projectId={workspace.project?.id} />
        <Settings timeline={timeline} savedTimeline={savedTimeline} onLayoutChange={changeLayout} busy={disabled} status={status} agent={agent} onSaved={next => { setPreferences(next); setLocalePreference(next.locale); }} />
        <HeaderMore exportDisabled={!hasSession || phase === "stopping"} onExport={exportMeeting} onCompact={() => void window.callme.showCompact().catch(error => report(String(error)))} onHelp={() => setOnboardingRequest(value => value + 1)} />
      </div>
    </header>
    <Onboarding requestOpen={onboardingRequest} showTrigger={false} />

    {phase === "done" ? !reviewOpen && completion : <><section className={inCall ? "live-controls" : "setup"} aria-label={t("Источники встречи")}>
      {inCall ? <>
        <span className="recorded-window" title={source?.name}><Icon name="screen" /><span>{source?.id.startsWith("screen:") && t("Весь экран: ")}{source?.name || t("Окно созвона")}</span></span>
        {meters}
      </> : <>
        <Field id="microphone" label={t("Микрофон")} icon="mic">
          <Select id="microphone" aria-label={t("Микрофон")} disabled={disabled} value={micId} onOpen={() => void discoverMicrophones()} title={t("При открытии списка кратко включаем микрофон. Звук не сохраняется.")} onChange={e => setMicId(e.target.value)}>
            <option value="">{t("По умолчанию")}</option>
            {microphoneChecking && <option value="checking" disabled>{t("Ищем микрофоны…")}</option>}
            {microphones.filter(d => d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications").map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || t("Микрофон {number}", { number: i + 1 })}</option>)}
          </Select>
        </Field>
        <Field id="meeting-window" label={t("Окно созвона")} icon="screen">
          <Select id="meeting-window" aria-label={t("Окно созвона")} disabled={disabled} value={sourceId} onChange={e => setSourceId(e.target.value)}>
            <option value="">{refreshing ? t("Ищем доступные окна…") : sources.length ? t("Выберите окно созвона") : t("Откройте окно созвона")}</option>
            {sources.map(s => <option key={s.id} value={s.id}>{s.id.startsWith("screen:") ? t("Весь экран: ") : ""}{s.name}</option>)}
          </Select>
        </Field>
        <IconButton icon="refresh" loading={refreshing} disabled={disabled || microphoneChecking} onClick={() => void refresh()} aria-label={t("Обновить список окон и устройств")} title={t("Обновить окна и устройства")} />
      </>}
      <div className="start-control">
        <div className={"timer " + (phase === "live" ? "is-live" : "")} aria-label={t("Длительность встречи: {time}", { time: time(elapsed) })}><span className="status-dot" /><span>{time(elapsed)}</span></div>
        {inCall ?
          <>
            <Button className="toggle-pause" icon={phase === "paused" ? "play" : "pause"} loading={pauseChanging} onClick={() => void togglePause()}>{phase === "paused" ? t("Продолжить") : t("Пауза")}</Button>
            <Button className="finish-meeting" icon="stop" disabled={pauseChanging} onClick={() => void stop()}>{t("Завершить")}</Button>
          </> :
          <Button variant="primary" icon="play" loading={phase === "starting" || phase === "stopping"} disabled={disabled || microphoneChecking || status.state !== "ready" || !sourceId} onClick={() => void start()}
            title={status.state !== "ready" ? readyLabel : !sourceId ? t("Выберите окно созвона") : t("Включить микрофон, системный звук и захват выбранного окна")}>
            {phase === "starting" ? t("Подключаем…") : phase === "stopping" ? t("Завершаем…") : hasSession ? t("Новая встреча") : t("Начать встречу")}
          </Button>}
      </div>
    </section>

    {!inCall && meters}</>}

    {message && <div className={"alert " + message.severity} role={message.severity === "error" ? "alert" : "status"}>
      <Icon name={message.severity === "error" ? "warning" : "check"} /><span>{t(message.message)}</span>
      <IconButton icon="close" size="small" className="alert-dismiss" onClick={() => setMessages([])} aria-label={t("Скрыть уведомление")} title={t("Скрыть уведомление")} />
    </div>}

    {results.transcriptStale && phase === "done" && <div className="transcript-stale-notice" role="status"><span>{t("Расшифровка исправлена. Прежние итоги устарели.")}</span><Button size="compact" variant="text" onClick={() => setResultsOpen(old => old + 1)}>{t("Проверить итоги")}</Button></div>}
    {phase === "done" && <MeetingReview completion={completion} key={sessionEpoch} open={reviewOpen} results={results} lines={lines} note={note}
      project={workspace.project?.name} goal={workspace.context.goal} startedAt={startedAt} time={time} summary={summary} pending={autoSummaryPending}
      connected={agent.state === "ready"} busy={loadingMeeting} onRetry={!postActionBusy && agent.state === "ready" && lines.length ? generateResults : undefined}
      onEdit={() => setResultsOpen(old => old + 1)} onSave={saveResults} />}
    <main className={timeline ? "workspace timeline" : "workspace"} data-pinned={pinnedSource ? "true" : undefined} hidden={phase === "done" && reviewOpen}>
      <section className="conversation" aria-label={t("Расшифровка встречи")}>
        <div className="pane-header"><h2>{timeline ? t("Лента встречи") : t("Расшифровка")}</h2><Materials trigger={materialsTrigger} onClosed={context => setWorkspace(previous => previous.project?.id !== workspace.project?.id ? previous : { ...previous, context })} source={source} preview={preview} frameAt={frameAt} phase={phase} epoch={sessionEpoch} project={workspace.project} onGoalSaved={goal => setWorkspace(previous => previous.project?.id !== workspace.project?.id ? previous : { ...previous, context: { ...previous.context, goal } })} onSnapshot={() => { if (!capture.current?.snapshot()) report(t("Кадр пока недоступен. Повторите через секунду."), "info"); }} onChooseWindow={phase === "idle" ? () => window.setTimeout(() => document.getElementById("meeting-window")?.focus(), 0) : undefined} />
          {timeline && phase !== "done" && <Button variant="quiet" size="compact" onClick={openResults}>{t("meetingResults")}</Button>}
          <Button size="compact" className="layout-switch" aria-label={timeline ? t("Две панели") : t("Лента")} title={timeline ? t("Две панели") : t("Лента")} variant="quiet" icon={timeline ? "panels" : "timeline"} onClick={() => changeLayout(!timeline)}>
            <span>{timeline ? t("Две панели") : t("Лента")}</span>
          </Button>
        </div>
        <div className="conversation-history">
        <Button className="skip-feed" size="compact" onClick={event => event.currentTarget.closest("main")?.querySelector<HTMLElement>(".quick-notes textarea:enabled, .timeline-entry textarea:enabled, .timeline-entry .assistant-empty button:enabled, .timeline-modes button:last-child")?.focus()}>{t("Перейти к вводу")}</Button>
        <div className="transcript" ref={transcript} onScroll={readingRecap ? undefined : onTranscriptScroll}>
          <div ref={transcriptBody}>
          {readingRecap ? <>
            <Preparation key={workspace.project?.id ?? "quick"} workspace={workspace} sourceSelected={!!sourceId}
              projectDisabled={projectDisabled} openProject={() => projectTrigger.current?.click()} openMaterials={() => materialsTrigger.current?.click()} time={time} />
            {workspace.project && <ProjectRecap key={"recap-" + workspace.project.id} projectId={workspace.project.id} time={time} />}
          </> :
          lines.length === 0 && (!timeline || !assistantMessages.length) && <div className="empty-transcript">
            <p>{phase === "live" ? t("Слушаем…") :
              phase === "stopping" ? t("Обрабатываем последние фразы…") :
              phase === "done" ? t("Речь не распознана.") : t("Реплики появятся во время встречи.")}</p>
          </div>}
          <TranscriptRows lines={lines} pinnedId={pinnedSource && pinned?.id} onPin={pinReply} messages={timeline ? assistantMessages : undefined} startedAt={startedAt}
            phase={phase} blocked={phase === "done" && (postActionBusy || loadingMeeting)} onEdit={setEditingLine} time={time}
            results={results} onSave={saveResults} onOpenResults={openResults} onAddNote={addNote} onError={report} />
          </div>
        </div>
        {!readingRecap && awayFromBottom && (lines.length > 0 || timeline) && <FollowLatest label={timeline ? t("К концу ленты") : t("К последней реплике")} onClick={followLatest} />}
        </div>
        {!timeline && <section className="quick-notes" aria-label={t("Заметки встречи")}><div className="quick-notes-heading"><h2>{t("Заметки")}</h2></div>
          {noteField}<div className="quick-notes-actions">{noteStatus}</div>
        </section>}
      </section>

      {pinned && pinnedSource && <PinnedReply key={pinned.id} message={pinned} line={pinnedSource} time={time}
        onJump={jumpToEvidence} onReturn={returnReply} onAddNote={addNote} onError={report} />}
      <Assistant status={agent} messages={assistantMessages} timeline={timeline} notes={noteField} noteLabel={noteStatus} phase={phase} enterToSend={preferences.enterToSend} replyTarget={latestRemote} sessionEpoch={sessionEpoch} note={note} onPrepared={id => { sessionId.current = id; noteSaved.current = note; setHasSession(true); }} onAddNote={addNote} onError={report} onOpenResults={openResults} />
    </main>
    <TranscriptEditor line={editingLine} sessionId={sessionId.current} blocked={phase !== "done" || postActionBusy} onClose={() => setEditingLine(null)} onEdited={value => { const next = linesRef.current.map(line => line.id === value.line.id ? value.line : line); linesRef.current = next; setLines(next); setResults(value.results); }} />
    <Results value={results} lines={lines} phase={phase} agent={agent} busy={postActionBusy} hasProject={!!workspace.project} summaryText={[...assistantMessages].reverse().find(message => message.role === "assistant" && message.kind === "summary" && message.state === "done")?.text || ""} generating={assistantMessages.some(message => message.state === "streaming" && message.kind === "summary")} canGenerate={agent.state === "ready" && lines.length > 0} onGenerate={generateResults} onCancel={async () => { const message = [...assistantMessages].reverse().find(item => item.state === "streaming" && item.kind === "summary"); if (message) await window.callme.agentCancel(message.id); }} onSave={saveResults} onJump={id => {
      setReviewOpen(false);
      requestAnimationFrame(() => jumpToEvidence(id));
    }} openSignal={resultsOpen} />

    {status.state !== "ready" && <footer className="app-footer"><span className={"engine-status " + status.state} title={whisperStatusLabel(status, t)}><span className="status-dot" />{readyLabel}</span></footer>}
  </div>;
}
