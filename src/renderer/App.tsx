import { useCallback, useEffect, useMemo, useLayoutEffect, useRef, useState } from "react";
import { DEFAULT_APP_SETTINGS, type AgentStatus, type AppSettings, type AssistantMessage, type HealthEvent, type MeetingResults, type TranscriptLine, type WhisperStatus, type WindowSource, type WorkspaceSnapshot } from "../shared";
import { Meter, SoundCheck } from "./SoundCheck";
import { RecognitionProgress } from "./RecognitionProgress";
import { RecoveryNotice } from "./RecoveryNotice";
import { Capture } from "./capture";
import { useMeetingFrames } from "./useMeetingFrames";
import { FrameViewer } from "./FrameViewer";
import { FrameAnalysis } from "./FrameAnalysis";
import { LiveCapture } from "./LiveCapture";
import { FRAME_MAX_AGE_MS, type FrameStatus } from "../shared";
import type { CaptureGap, CaptureInterruption } from "../shared";
import { interruptionLabel } from "./capture-labels";
import "./capture-recovery.css";
import { Settings } from "./Settings";
import { Button, FollowLatest, Field, Icon, IconButton, Select, TextArea } from "./ui";
import { Assistant } from "./Assistant";
import { useAssistantLayout } from "./useAssistantLayout";
import { AssistantLayout } from "./AssistantLayout";
import { Materials } from "./Materials";
import { MeetingReview } from "./MeetingReview";
import { Meetings, type BrowseMeetings, type HistoryReturn } from "./Meetings";
import { Example, Preparation } from "./Preparation";
import { ProjectRecap } from "./ProjectRecap";
import { Projects } from "./Projects";
import { Results } from "./Results";
import { cachedTheme, useTheme } from "./theme";
import { TranscriptEditor } from "./TranscriptEditor";
import { useI18n } from "./i18n";
import { TranscriptRows } from "./TranscriptRows";
import { Onboarding } from "./Onboarding";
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

export function App() {
  const browseMeetings = useRef<BrowseMeetings>(null);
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
  const [gaps, setGaps] = useState<CaptureGap[]>([]);
  const [recovery, setRecovery] = useState<CaptureInterruption>();
  const recovering = useRef<CaptureInterruption | undefined>(undefined);
  const [editingLine, setEditingLine] = useState<TranscriptLine | null>(null);
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [note, setNote] = useState("");
  const [levels, setLevels] = useState({ self: 0, remote: 0 });
  const [preview, setPreview] = useState("");
  const [frameAt, setFrameAt] = useState<number | null>(null);
  const [frameState, setFrameState] = useState<FrameStatus | "saving" | "stale">();
  const [savedShot, setSavedShot] = useState<string>();
  useEffect(() => {
    if (!savedShot) return;
    const timeout = setTimeout(() => setSavedShot(undefined), 1500);
    return () => clearTimeout(timeout);
  }, [savedShot]);
  const pendingFrame = useRef<{ dataUrl: string; atMs: number; manual: boolean; single: boolean } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [messages, setMessages] = useState<HealthEvent[]>([]);
  const [hasSession, setHasSession] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [noteState, setNoteState] = useState<"draft" | "saving" | "saved" | "idle" | "error">("draft");
  const [preferences, setPreferences] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS, theme: cachedTheme() });
  const screenEnabled = preferences.screenContext && !preferences.useApi;
  const captureFrames = useRef(false);
  useTheme(preferences.theme);
  const [agent, setAgent] = useState<AgentStatus>({ state: "disconnected", label: "Помощник не подключён" });
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([]);
  const [analyzingFrames, setAnalyzingFrames] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [loadingMeeting, setLoadingMeeting] = useState(false);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [meetingTitle, setMeetingTitle] = useState("");
  const materialsTrigger = useRef<HTMLButtonElement>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot>({ project: null, context: { goal: "", files: [] } });
  const preparing = phase === "idle" && !lines.length;
  const { follow, readingRecap, hasInline, layout, savedLayout, changeLayout, pinReply, returnReply, pinned, pinnedSource, question, selection } =
    useAssistantLayout(assistantMessages, lines, sessionEpoch, preparing);
  const { viewport: transcript, body: transcriptBody, awayFromBottom, followLatest, jumpTo: jumpToEvidence, onScroll: onTranscriptScroll } = follow;
  const timeline = layout !== "split";
  const showSide = layout === "side" && !!pinned;
  const setupView = readingRecap && timeline && !showSide;
  useLayoutEffect(() => {
    if (readingRecap && transcript.current) transcript.current.scrollTop = 0;
  }, [readingRecap, workspace.project?.id, sessionEpoch, transcript]);
  const [results, setResults] = useState<MeetingResults>({ sessionId: "", revision: 0, items: [] });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const resumeReview = useRef<HTMLButtonElement>(null);
  const viewRecording = () => {
    setReviewOpen(false);
    requestAnimationFrame(() => resumeReview.current?.focus({ preventScroll: true }));
  };
  const [interrupted, setInterrupted] = useState(false);
  const [startedAt, setStartedAt] = useState("");
  const [reviewLocked, setReviewLocked] = useState(false);
  const canLeaveReview = useRef<() => Promise<boolean>>(null);
  const [exporting, setExporting] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(0);
  const [autoSummaryPending, setAutoSummaryPending] = useState(false);
  const [completionSaved, setCompletionSaved] = useState(false);
  const noteEpoch = useRef(0);
  const noteSaved = useRef<string | null>("");
  const latestNote = useRef(note);
  latestNote.current = note;
  // Only inactive, unsaved drafts live here. Session notes belong to the journal.
  const parkedNotes = useRef(new Map<string | null, string>());
  const sessionId = useRef("");
  const capture = useRef<Capture | null>(null);
  const shots = useMeetingFrames(sessionId, capture, sessionEpoch, phase, screenEnabled && frameState !== "off");
  useLayoutEffect(() => {
    captureFrames.current = screenEnabled && !shots.stillLimit && frameState !== "off";
    if (phase !== "live" || !screenEnabled) {
      pendingFrame.current = null;
      setSavedShot(undefined);
      setFrameState(undefined);
    }
  }, [screenEnabled, shots.stillLimit, frameState, phase]);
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
      if (!capture.current && !recovering.current) setMicId(old => !old || available.some(device => device.deviceId === old) ? old : "");
    }
  };
  const discoverMicrophones = async () => {
    if ((disabled && !recovery) || microphoneCheckPending.current || !microphoneRefreshNeeded.current) return;
    microphoneCheckPending.current = true; setMicrophoneChecking(true);
    let token: string | undefined, stream: MediaStream | undefined, expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!recovery) token = await window.callme.prepareMicrophone();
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
  const windowRequest = useRef(0);
  const refresh = async () => {
    const request = ++windowRequest.current;
    const origin = sessionId.current;
    microphoneRefreshNeeded.current = true;
    setRefreshing(true);
    try {
      const windows = await window.callme.windows();
      if (request !== windowRequest.current || origin !== sessionId.current) return;
      setSources(windows);
      setSourceId(old => windows.some(s => s.id === old) ? old : "");
    } catch (e) {
      if (request === windowRequest.current && origin === sessionId.current) report(String(e));
    } finally { if (request === windowRequest.current) setRefreshing(false); }
    // Device enumeration can wait for an active document. It must not hide the window list.
    void navigator.mediaDevices.enumerateDevices().then(updateMicrophones).catch(() => {});
  };
  const interrupt = (reason: CaptureInterruption) => {
    if (stopInProgress.current) return;
    const alreadyStopped = !!recovering.current;
    recovering.current = reason;
    setRecovery(reason);
    if (alreadyStopped) return;
    if (reason === "window") setSourceId("");
    setPhase("paused"); setLevels({ self: 0, remote: 0 }); setPreview(""); setFrameAt(null);
    const instance = capture.current;
    capture.current = null;
    // Drop queued work immediately on sleep. It must not flush into a fast reconnect.
    void instance?.stop(true);
    void refresh();
  };
  const connectCapture = async (id: string, recoveringFrom?: CaptureInterruption) => {
    const instance = new Capture({
      level(source, value) { setLevels(old => ({ ...old, [source]: value })); },
      framesEnabled: () => captureFrames.current && !pendingFrame.current,
      burstActive: () => !!shots.active.current,
      frame(dataUrl, atMs, manual = false, burst) {
        const single = !!burst && burst !== shots.active.current;
        pendingFrame.current = { dataUrl, atMs, manual, single };
        if (manual && (!burst || single)) setFrameState("saving");
        window.callme.frame(dataUrl, atMs, id, burst);
      },
      problem(message, severity) { window.callme.health(message, severity); },
      interrupted(reason) {
        if (capture.current !== instance || stopInProgress.current) return;
        void window.callme.setCapturePaused(true, id, reason).catch(() => {
          if (sessionId.current === id && !stopInProgress.current) void stopRef.current();
        });
        interrupt(reason);
      }
    }, id, anchor.current);
    capture.current = instance;
    try { await instance.start(micId); }
    catch (error) {
      if (capture.current !== instance || stopInProgress.current) return;
      throw error;
    }
    if (capture.current !== instance || stopInProgress.current) return;
    if (recoveringFrom) {
      if (instance.interruption) throw new Error(interruptionLabel[instance.interruption]);
      await window.callme.setCapturePaused(false, id, recoveringFrom);
      if (capture.current !== instance || stopInProgress.current) return;
      recovering.current = undefined;
      setRecovery(undefined);
    }
    if (instance.activate()) setPhase("live");
    else if (instance.interruption) {
      interrupt(instance.interruption);
      await window.callme.setCapturePaused(true, id, instance.interruption);
    }
  };
  const retryCapture = async () => {
    const id = sessionId.current;
    if (!recovery || !sourceId || pauseChanging || microphoneCheckPending.current) return;
    setPauseChanging(true); setMessages([]);
    try {
      await window.callme.selectWindow(sourceId, id);
      if (id !== sessionId.current || stopInProgress.current) return;
      await connectCapture(id, recovery);
    } catch (error) {
      if (sessionId.current !== id || stopInProgress.current) return;
      await capture.current?.stop();
      capture.current = null;
      report(error instanceof Error && !error.message.includes("Error invoking remote method") ? error.message : "Проверьте источники записи.");
      void refresh();
    } finally { setPauseChanging(false); }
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
      window.callme.onFrameStatus(({ sessionId: id, atMs, status, id: frameId, burst }) => {
        const pending = pendingFrame.current;
        if (id !== sessionId.current || !pending || pending.atMs !== atMs) return;
        pendingFrame.current = null;
        if (status === "limit") shots.markStillLimit();
        if (pending.single) {
          if (status === "saved" && frameId) setSavedShot(frameId);
          else report("Снимок не сохранён. Проверьте захват экрана и повторите попытку.", "info");
        }
        if (status === "saved" && frameId) shots.saved({ id: frameId, atMs, burst });
        if (burst && status === "saved") {
          setPreview(pending.dataUrl);
          setFrameAt(null);
          setFrameState("saved");
          return;
        }
        if (status === "saved") {
          setPreview(pending.dataUrl);
          setFrameAt(atMs);
        } else if (status !== "skipped") {
          setPreview(""); setFrameAt(null);
        }
        if (status !== "skipped" || pending.manual) setFrameState(status);
      }),
      window.callme.onCaptureGap(({ sessionId: id, gap }) => {
        if (id !== sessionId.current || stopInProgress.current) return;
        if (gap.endMs === undefined) interrupt(gap.reason);
        setGaps(old => gap.endMs === undefined ? [...old, gap] : [...old.slice(0, -1), gap]);
      }),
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
    const onDeviceChange = () => {
      microphoneRefreshNeeded.current = true;
      const current = capture.current;
      void navigator.mediaDevices.enumerateDevices().then(devices => {
        if (current !== capture.current) return;
        updateMicrophones(devices);
        current?.devicesChanged(devices);
      }).catch(() => {});
    };
    navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
    return () => { off.forEach(fn => fn()); navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange); };
  }, []);
  useEffect(() => {
    if (!autoSummaryPending || autoSummaryAttempted.current) return;
    if (agent.api || agent.state !== "ready") { setAutoSummaryPending(false); return; }
    if (!lines.length || assistantMessages.some(message => message.state === "streaming")) return;
    autoSummaryAttempted.current = true;
    void generateResults(true).catch(error => report(error instanceof Error ? error.message : String(error)))
      .finally(() => setAutoSummaryPending(false));
  }, [autoSummaryPending, agent.api, agent.state, lines.length, assistantMessages]);
  useEffect(() => {
    if (phase !== "live" && phase !== "paused") return;
    const timer = setInterval(() => setElapsed(performance.now() - anchor.current), 250);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (!hasSession) { setNoteState("draft"); return; }
    if (loadingMeeting || phase === "starting" || phase === "stopping") return;
    if (note === noteSaved.current) { setNoteState("idle"); return; }
    let current = true;
    const epoch = noteEpoch.current;
    const targetSession = sessionId.current;
    setNoteState("saving");
    const timer = setTimeout(() => {
      if (epoch !== noteEpoch.current) return;
      // A quick undo while the write is in flight must still persist the reverted text.
      noteSaved.current = null;
      void window.callme.note(note, targetSession).then(() => { if (current) { noteSaved.current = note; setNoteState(note.trim() ? "saved" : "idle"); } })
        .catch(e => { if (current) { setNoteState("error"); report(String(e)); } });
    }, 450);
    return () => { current = false; clearTimeout(timer); };
  }, [note, hasSession, sessionEpoch, loadingMeeting, phase]);

  useEffect(() => {
    if (noteState !== "saved") return;
    const timer = window.setTimeout(() => setNoteState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [noteState]);

  const start = async () => {
    if (disabled || microphoneCheckPending.current || !sourceId) return;
    noteEpoch.current++;
    autoSummaryAttempted.current = false; setAutoSummaryPending(false);
    setSessionEpoch(old => old + 1);
    setPhase("starting"); setMessages([]); setPreview(""); setFrameAt(null);
    setCompletionSaved(false);
    setInterrupted(false);
    setGaps([]);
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
      anchor.current = performance.now() - Math.max(0, Date.now() - Date.parse(started.startedAt));
      if (!recovering.current) await connectCapture(started.sessionId);
    } catch (e) {
      await capture.current?.stop();
      capture.current = null;
      recovering.current = undefined; setRecovery(undefined);
      await window.callme.stop().catch(() => {});
      setPhase("idle"); setLevels({ self: 0, remote: 0 });
      setSessionEpoch(old => old + 1);
      report(e instanceof Error ? e.message : String(e));
    }
  };
  const stop = async () => {
    if (stopInProgress.current || phase === "stopping") return;
    stopInProgress.current = true;
    recovering.current = undefined; setRecovery(undefined);
    setElapsed(performance.now() - anchor.current);
    setPhase("stopping");
    let failure: unknown;
    try { await Promise.all([shots.finishClip(), capture.current?.stop()]); } catch (error) { failure = error; }
    capture.current = null;
    setLevels({ self: 0, remote: 0 });
    try { await window.callme.note(note, sessionId.current); } catch (error) { failure ||= error; }
    // A note-write failure must never leave native capture acceptance running.
    try { await window.callme.stop(!failure && preferences.weeklyReport ? sessionId.current : undefined); } catch (error) { failure ||= error; }
    setTaskOpen(false);
    setReviewOpen(!failure);
    setCompletionSaved(!failure); setPhase("done");
    if (failure) report(failure instanceof Error ? failure.message : String(failure));
    else if (!preferences.useApi && preferences.autoSummary && agent.state === "ready" && linesRef.current.length && !autoSummaryAttempted.current) setAutoSummaryPending(true);
    stopInProgress.current = false;
  };
  stopRef.current = stop;
  const togglePause = async () => {
    const instance = capture.current;
    const id = sessionId.current;
    if (!instance || pauseChanging || (phase !== "live" && phase !== "paused")) return;
    setPauseChanging(true);
    try {
      if (phase === "live") {
        await Promise.all([shots.finishClip(), instance.pause()]);
        if (capture.current !== instance || stopInProgress.current) return;
        setPhase("paused"); setLevels({ self: 0, remote: 0 }); setPreview(""); setFrameAt(null);
        await window.callme.setCapturePaused(true, id);
      } else {
        await window.callme.setCapturePaused(false, id);
        await instance.resume();
        if (capture.current === instance && !stopInProgress.current) setPhase("live");
      }
    } catch (error) {
      if (capture.current !== instance || stopInProgress.current) return;
      if (instance.isPaused()) { setPhase("paused"); setLevels({ self: 0, remote: 0 }); await window.callme.setCapturePaused(true, id).catch(() => {}); }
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
      const snapshot = await switchWithNote(() => window.callme.openMeeting(id));
      sessionId.current = snapshot.meeting.id;
      noteSaved.current = snapshot.note;
      // Reset the local review before displaying data from another journal.
      setSessionEpoch(old => old + 1);
      const ordered = [...snapshot.lines].sort((a, b) => a.startMs - b.startMs);
      setLines(ordered); setNote(snapshot.note); setAssistantMessages(snapshot.messages);
      setResults(snapshot.results || await window.callme.meetingResults());
      setWorkspace(snapshot.workspace); setHasSession(true); setPhase("done"); setMeetingTitle(snapshot.meeting.title);
      setCompletionSaved(true);
      setStartedAt(snapshot.meeting.startedAt);
      setInterrupted(snapshot.meeting.interrupted);
      setGaps(snapshot.gaps ?? []);
      setPreview(""); setSourceId(""); setFrameAt(null);
      const lastGap = snapshot.gaps?.at(-1);
      const duration = snapshot.meeting.endedAt ? Date.parse(snapshot.meeting.endedAt) - Date.parse(snapshot.meeting.startedAt) : 0;
      setElapsed(Math.max(Number.isFinite(duration) ? duration : 0, ordered.at(-1)?.endMs || 0, lastGap?.endMs ?? lastGap?.startMs ?? 0));
      setMessages([]);
      followLatest();
    } catch (e) { report(e instanceof Error ? e.message : String(e)); throw e; }
    finally { setLoadingMeeting(false); }
  };
  const [historyReturn, setHistoryReturn] = useState<HistoryReturn>();
  const [resultTarget, setResultTarget] = useState<{ sessionId: string; itemId: string }>();
  const openHistory = async (id: string, review: boolean, resumeDraft = false, itemId?: string, back?: HistoryReturn) => {
    if (disabled) return;
    if (phase !== "done" || id !== sessionId.current) {
      if (canLeaveReview.current && !await canLeaveReview.current()) return;
      await loadMeeting(id);
    }
    setHistoryReturn(back);
    setResultTarget(itemId ? { sessionId: id, itemId } : undefined);
    setTaskOpen(resumeDraft);
    setReviewOpen(review);
  };
  const selectProject = async (id: string | null) => {
    if (canLeaveReview.current && !await canLeaveReview.current()) return false;
    setEditingLine(null);
    noteEpoch.current++;
    autoSummaryAttempted.current = false; setAutoSummaryPending(false);
    const next = await switchWithNote(() => window.callme.selectProject(id));
    setHistoryReturn(undefined); setResultTarget(undefined); setTaskOpen(false);
    const key = next.project?.id ?? null;
    if (key !== (workspace.project?.id ?? null)) setSourceId("");
    const draft = parkedNotes.current.get(key) ?? "";
    parkedNotes.current.delete(key);
    noteSaved.current = ""; sessionId.current = "";
    setMessages([]);
    if (phase === "done") void refresh();
    setGaps([]);
    setWorkspace(next); setLines([]); linesRef.current = []; setNote(draft); setAssistantMessages([]); setResults({ sessionId: "", revision: 0, items: [] });
    setHasSession(false); setMeetingTitle(""); setPreview(""); setFrameAt(null); setElapsed(0); setPhase("idle"); followLatest(); setSessionEpoch(old => old + 1);
    return true;
  };
  const generateResults = async (automatic = false) => {
    const result = await window.callme.agentAsk({ text: locale === "en" ? "Summarize the recording: topics, decisions, tasks and unresolved questions, if any. Do not invent owners, deadlines or evidence." : "Кратко подведи итоги записи: о чём говорили, решения, задачи и открытые вопросы, если они были. Не выдумывай исполнителей, сроки или источники.", mode: "summary", automatic, webSearch: false, note });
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
  const openResults = useCallback(() => {
    if (phase === "done") { setTaskOpen(false); setReviewOpen(true); }
    else setResultsOpen(old => old + 1);
  }, [phase]);
  const addNote = useCallback((text: string) => {
    const draft = latestNote.current;
    const combined = draft.trim() ? draft.trimEnd() + "\n\n" + text : text;
    if (combined.length > 100000) { report("В заметках недостаточно места для этого ответа."); return false; }
    setNote(combined); report("Добавлено в заметки.", "info"); return true;
  }, [report]);
  const latestRemote = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].source === "remote") return lines[i];
  }, [lines]);
  const summary = phase === "done" ? [...assistantMessages].reverse().find(message => message.role === "assistant" && message.kind === "summary") : undefined;
  const postActionBusy = autoSummaryPending || assistantMessages.some(message => message.state === "streaming");
  const followUpBusy = phase === "done" && (postActionBusy || reviewLocked || exporting);
  const projectDisabled = disabled || postActionBusy || followUpBusy;
  const source = sources.find(s => s.id === sourceId);
  const activeMic = microphones.find(device => device.deviceId === micId)?.label || t("По умолчанию");
  const message = messages.at(-1);
  const meetingLabel = phase === "live" ? t("Идёт встреча") : phase === "paused" ? t("Запись на паузе") : phase === "done" ? t("Встреча завершена") :
    phase === "starting" ? t("Подключение") : phase === "stopping" ? t(status.pending ? "Обрабатываем последние фразы…" : "Завершение встречи") : t("Новая встреча");
  const headerStatus = loadingMeeting ? t("Открываем встречу…") : meetingTitle || (phase !== "idle" && phase !== "done" ? meetingLabel : "");

  const readyLabel = status.state === "ready" ? t("Распознавание готово") : status.state === "loading" ? t("Загружаем распознавание…") :
    status.state === "missing" ? t("Модель не установлена") : t("Распознавание недоступно");
  const noteLabel = noteState === "error" ? t("Заметки не сохранены") :
    noteState === "saving" ? t("Сохраняем заметки…") :
    noteState === "saved" && note.trim() ? t("Заметки сохранены") :
    noteState === "draft" && note.trim() ? t("Черновик до начала встречи") : "";
  const noteField = <TextArea id="meeting-notes" aria-label={t("Заметки")} placeholder={t("Записать важное…")} rows={timeline ? 1 : 2} value={note} onChange={event => setNote(event.target.value)} maxLength={100000} spellCheck />;
  const noteStatus = <span role="status" className={"secondary-label note-state " + noteState}>{noteLabel}</span>;
  const soundCheck = phase === "idle" && <SoundCheck micId={micId} sourceId={sourceId} disabled={!sourceId || disabled || microphoneChecking || refreshing} />;
  const meters = (
    <div className="audio-status">
      <Meter source="self" name={t("Вы")} title={inCall ? t("Микрофон") + " — " + activeMic : t("Звук вашего микрофона")} value={levels.self} active={phase === "live"} />
      <Meter source="remote" name={t("Собеседники")} title={t("Системный звук всех приложений на выбранном выходе")} value={levels.remote} active={phase === "live"} />
      {soundCheck}
      {inCall && <div className="capture-controls">
        {!!status.pending && <RecognitionProgress {...status} />}
        {phase === "paused" && <span className="capture-progress" role="status">{t("Звук и кадры не поступают")}</span>}
      </div>}
    </div>
  );
  const exportDisabled = !hasSession || phase === "stopping" || exporting || followUpBusy || loadingMeeting;
  const exportMeeting = async () => {
    if (exportDisabled) return;
    setExporting(true);
    try {
      await flushMeetingNote();
      if (await window.callme.export()) report("Встреча сохранена в Markdown.", "info");
    } catch (error) { report(String(error)); }
    finally { setExporting(false); }
  };
  const cancelSummary = async () => {
    const message = [...assistantMessages].reverse().find(item => item.state === "streaming" && item.kind === "summary");
    if (message) await window.callme.agentCancel(message.id);
  };
  const flushMeetingNote = async () => {
    if (hasSession && note !== noteSaved.current) {
      await window.callme.note(note, sessionId.current);
      noteSaved.current = note;
    }
  };
  const startFresh = () => void selectProject(workspace.project?.id || null).catch(error => report(String(error)));

  const reviewDisabled = reviewLocked || exporting || loadingMeeting;
  const completion = phase === "done" && <section className={"post-recording" + (reviewOpen ? " reviewing" : "")} aria-label={t("Завершённая запись")}>
    <div className="completion-status">
      <Icon name={interrupted || !completionSaved ? "warning" : "check"} />
      <strong>{interrupted ? t("Запись прервана") : completionSaved ? t("Встреча сохранена") : t("Запись завершена с ошибкой")}</strong>
      {elapsed >= 1000 && <span className="meeting-duration" title={t("Длительность {time}", { time: time(elapsed) })}><Icon name="clock" />{time(elapsed)}</span>}
    </div>
    <div className="done-actions">
      {reviewOpen && <Button disabled={reviewDisabled} icon="history" variant="quiet" onClick={viewRecording}>{t("К записи")}</Button>}
      <Button className="meeting-export" variant="quiet" icon="download" loading={exporting} disabled={exportDisabled} onClick={exportMeeting}
        title={t("Сохранить расшифровку, заметки, итоги и переписку в Markdown")}>{t("Экспорт встречи")}</Button>
      <Button variant={reviewOpen ? "secondary" : "quiet"} icon="plus" disabled={followUpBusy || loadingMeeting} title={postActionBusy ? t("Дождитесь ответа или остановите его") : workspace.project ? t("Продолжить обсуждение проекта на новой встрече") : t("Подготовить новую встречу")} onClick={startFresh}>{t("Новая встреча")}</Button>
      {!reviewOpen && <Button ref={resumeReview} disabled={reviewDisabled} variant="primary" onClick={() => setReviewOpen(true)}>{t(taskOpen ? "Продолжить задачу" : "Разобрать встречу")}</Button>}
    </div>
  </section>;

  return <div className={setupView ? "app is-preparing" : "app"} data-testid="stt-status" data-state={status.state}>
    <header className={"app-header" + (headerStatus || historyReturn ? " has-meeting-heading" : "")}>
      <div className="brand" aria-label="LazyCall">
        <BrandMark />
        <h1 aria-label="LazyCall"><BrandWordmark /></h1>
      </div>
      {historyReturn && phase === "done" ? <div className="history-path">
        <Button size="compact" variant="quiet" icon="back" onClick={historyReturn.restore} disabled={projectDisabled}>{t(historyReturn.label)}</Button>
        <span className="meeting-heading" title={headerStatus} role="status">{headerStatus}</span>
      </div> : headerStatus && <div className="meeting-heading" title={headerStatus} role="status">{headerStatus}</div>}
      <div className="header-actions" ref={headerActions} onPointerOver={event => event.currentTarget.removeAttribute("data-hints-dismissed")}>
        <Projects browse={scope => browseMeetings.current?.(scope)} workspace={workspace} disabled={projectDisabled} onSelected={async id => { await selectProject(id); }} onUpdated={async () => setWorkspace(await window.callme.workspace())} />
        <Meetings ref={browseMeetings} onReturnChange={setHistoryReturn} time={time} releaseCurrent={() => selectProject(workspace.project?.id ?? null)} disabled={projectDisabled} projectName={workspace.project?.name} onOpen={openHistory} projectId={workspace.project?.id} currentId={sessionId.current} onHistoryChange={() => setHistoryRevision(value => value + 1)} />
        <Settings openMeetings={projectDisabled ? undefined : () => browseMeetings.current?.()} layout={layout} savedLayout={savedLayout} onLayoutChange={changeLayout} busy={disabled} status={status} agent={agent} onSaved={next => { setPreferences(next); setLocalePreference(next.locale); }} />
        <HeaderMore exportDisabled={exportDisabled} onExport={exportMeeting} onCompact={() => void window.callme.showCompact().catch(error => report(String(error)))} onHelp={() => setOnboardingRequest(value => value + 1)} />
      </div>
    </header>
    <Onboarding requestOpen={onboardingRequest} showTrigger={false} />

    {phase === "done" ? !reviewOpen && completion : <>
    {setupView && <div className="prep-heading"><h2>{t("Новая встреча")}</h2><Example time={time} /></div>}
    {recovery && <div className="capture-interruption" role="alert">
      <Icon name="warning" /><strong>{t(interruptionLabel[recovery])}</strong>
      <span>{t("Проверьте источники и продолжите эту встречу.")}</span>
    </div>}
    <section className={recovery ? "setup capture-recovery" : inCall ? "live-controls" : "setup"} aria-label={t("Источники встречи")}>
      {inCall && !recovery ? <>
        <div className="recorded-window">
          <Icon name="screen" /><span title={source?.name}>{source?.id.startsWith("screen:") && t("Весь экран: ")}{source?.name || t("Окно созвона")}</span>
          {phase === "live" && <LiveCapture shots={shots} pauseChanging={pauseChanging}
            saving={frameState === "saving"} saved={!!savedShot} onSnapshot={() => {
              setSavedShot(undefined);
              // A single local capture uses the burst path, never the assistant's live frame.
              if (!capture.current?.snapshot(crypto.randomUUID())) report(t("Кадр пока недоступен. Повторите через секунду."), "info");
            }} />}
        </div>
        {meters}
      </> : <>
        <Field id="microphone" label={t("Микрофон")} icon="mic">
          <Select id="microphone" aria-label={t("Микрофон")} disabled={recovery ? pauseChanging : disabled} value={micId} onOpen={() => void discoverMicrophones()} title={t("При открытии списка кратко включаем микрофон. Звук не сохраняется.")} onChange={e => setMicId(e.target.value)}>
            <option value="">{t("По умолчанию")}</option>
            {micId && !microphones.some(m => m.deviceId === micId) && <option value={micId} disabled>{t("Микрофон недоступен")}</option>}
            {microphoneChecking && <option value="checking" disabled>{t("Ищем микрофоны…")}</option>}
            {microphones.filter(d => d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications").map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || t("Микрофон {number}", { number: i + 1 })}</option>)}
          </Select>
        </Field>
        <Field id="meeting-window" label={t("Окно созвона")} icon="screen">
          <Select id="meeting-window" aria-label={t("Окно созвона")} disabled={recovery ? pauseChanging || refreshing : disabled} value={sourceId} onChange={e => setSourceId(e.target.value)}>
            <option value="">{refreshing ? t("Ищем доступные окна…") : sources.length ? t("Выберите окно созвона") : t("Откройте окно созвона")}</option>
            {sources.map(s => <option key={s.id} value={s.id}>{s.id.startsWith("screen:") ? t("Весь экран: ") : ""}{s.name}</option>)}
          </Select>
        </Field>
        <IconButton icon="refresh" loading={refreshing} disabled={(recovery ? pauseChanging : disabled) || microphoneChecking} onClick={() => void refresh()} aria-label={t("Обновить список окон и устройств")} title={t("Обновить окна и устройства")} />
      </>}
      <div className="start-control">
        {setupView && soundCheck}
        {phase !== "idle" && <div className={"timer " + (phase === "live" ? "is-live" : "")} aria-label={t("Длительность встречи: {time}", { time: time(elapsed) })}><span className="status-dot" /><span>{time(elapsed)}</span></div>}
        {inCall ?
          <>
            <Button className="toggle-pause" variant={recovery ? "primary" : "secondary"} icon={phase === "paused" ? "play" : "pause"} loading={pauseChanging}
              disabled={!!recovery && (!sourceId || refreshing || microphoneChecking)} onClick={() => recovery ? void retryCapture() : void togglePause()}>{phase === "paused" ? t("Продолжить") : t("Пауза")}</Button>
            <Button className="finish-meeting" icon="stop" disabled={pauseChanging} onClick={() => void stop()}>{t("Завершить")}</Button>
          </> :
          <Button variant="primary" icon="play" loading={phase === "starting" || phase === "stopping"} disabled={disabled || refreshing || microphoneChecking || status.state !== "ready" || !sourceId} onClick={() => void start()}
            title={status.state !== "ready" ? readyLabel : !sourceId ? t("Выберите окно созвона") : t("Включить микрофон, системный звук и захват выбранного окна")}>
            {phase === "starting" ? t("Подключаем…") : phase === "stopping" ? t("Завершаем…") : hasSession ? t("Новая встреча") : t("Начать встречу")}
          </Button>}
      </div>
    </section>

    {!inCall && !setupView && meters}</>}
    {phase === "idle" && <RecoveryNotice revision={historyRevision} disabled={projectDisabled}
      onOpen={id => openHistory(id, false)} />}

    {message && <div className={"alert " + message.severity} role={message.severity === "error" ? "alert" : "status"}>
      {message.severity === "error" && <Icon name="warning" />}
      <span>{t(message.message)}</span>
      <IconButton icon="close" size="small" className="alert-dismiss" onClick={() => setMessages([])} aria-label={t("Скрыть уведомление")} title={t("Скрыть уведомление")} />
    </div>}

    {results.transcriptStale && phase === "done" && !reviewOpen && <div className="transcript-stale-notice" role="status"><span>{t("Расшифровка исправлена. Прежние итоги устарели.")}</span><Button size="compact" variant="text" onClick={openResults}>{t("Проверить итоги")}</Button></div>}
    {shots.clipError && <div role="alert" className="clip-warning">{t(shots.clipError)}
      <IconButton size="small" icon="close" aria-label={t("Скрыть уведомление")} onClick={shots.dismissClipError} /></div>}
    {shots.viewing && shots.frames.length > 0 && <FrameViewer key={sessionId.current} sessionId={sessionId.current}
      stillLimit={shots.stillLimit} onStillLimit={shots.markStillLimit}
      crops={shots.crops} onCrop={shots.crop}
      initialId={shots.viewing} quickMarkup={shots.quickMarkup} frames={shots.frames} lines={lines} time={time} selected={shots.selected}
      onStill={(frame, source) => {
        shots.saved(frame);
        shots.setSelected(previous => [...previous.filter(id => id !== source), frame.id]);
      }}
      onAnalyze={!agent.api && agent.state === "ready" ? () => setAnalyzingFrames(true) : undefined}
      analysis={analyzingFrames && <FrameAnalysis sessionId={sessionId.current} frames={shots.frames.filter(frame => shots.selected.includes(frame.id))}
        crops={shots.crops} messages={assistantMessages} time={time} onAddNote={addNote} onClose={() => setAnalyzingFrames(false)} />}
      onSelect={shots.setSelected} onClose={() => { setAnalyzingFrames(false); shots.open(undefined); }} />}

    {phase === "done" && <MeetingReview ref={canLeaveReview} shots={shots} preview={taskOpen} setPreview={setTaskOpen} resultTarget={resultTarget} weeklyReport={preferences.weeklyReport} completion={completion} key={sessionEpoch} open={reviewOpen} results={results} lines={lines} note={note}
      projectId={workspace.project?.id} project={workspace.project?.name} goal={workspace.context.goal} startedAt={startedAt} time={time} summary={summary} pending={autoSummaryPending}
      connected={agent.state === "ready"} busy={loadingMeeting || exporting || postActionBusy} onRetry={!postActionBusy && agent.state === "ready" && lines.length ? generateResults : undefined}
      onLock={setReviewLocked} onCancel={cancelSummary} beforeTransfer={flushMeetingNote} saved={completionSaved && !interrupted} onSave={saveResults} />}
    <main className={timeline ? "workspace timeline" : "workspace"} data-pinned={showSide ? "true" : undefined} hidden={phase === "done" && reviewOpen}>
      <section className="conversation" aria-label={t("Расшифровка встречи")}>
        <div className="pane-header">
          {!setupView && <h2>{timeline ? t("Лента встречи") : t("Расшифровка")}</h2>}
          <Materials preparing={setupView} api={agent.api} trigger={materialsTrigger} onClosed={context => setWorkspace(previous => previous.project?.id !== workspace.project?.id ? previous : { ...previous, context })} source={source} preview={preview} frameTime={frameAt === null ? undefined : time(frameAt)}
          shots={shots} frameState={!screenEnabled ? "off" : shots.stillLimit ? "limit" : frameAt !== null && elapsed - frameAt >= FRAME_MAX_AGE_MS && frameState === "saved" ? "stale" : frameState}
          phase={phase} epoch={sessionEpoch} project={workspace.project} onGoalSaved={goal => setWorkspace(previous => previous.project?.id !== workspace.project?.id ? previous : { ...previous, context: { ...previous.context, goal } })} onSnapshot={() => { if (!capture.current?.snapshot()) report(t("Кадр пока недоступен. Повторите через секунду."), "info"); }} onChooseWindow={phase === "idle" ? () => window.setTimeout(() => document.getElementById("meeting-window")?.focus(), 0) : undefined} />
          {timeline && phase !== "done" && <IconButton icon="results" aria-label={t("meetingResults")} title={t("meetingResults")} onClick={openResults} />}
          <AssistantLayout value={layout} onChange={changeLayout} />
        </div>
        <div className="conversation-history">
        <Button className="skip-feed" size="compact" onClick={event => event.currentTarget.closest("main")?.querySelector<HTMLElement>(".quick-notes textarea:enabled, .timeline-entry textarea:enabled, .timeline-entry .assistant-empty button:enabled, .timeline-modes button:last-child")?.focus()}>{t("Перейти к вводу")}</Button>
        <div className="transcript" ref={transcript} onScroll={readingRecap ? undefined : onTranscriptScroll}>
          <div ref={transcriptBody}>
          {readingRecap ? <>
            <Preparation key={workspace.project?.id ?? "quick"} workspace={workspace} openMaterials={() => materialsTrigger.current?.click()} />
            {!setupView && <Example time={time} />}
            {workspace.project && <ProjectRecap key={"recap-" + workspace.project.id + "-" + historyRevision} projectId={workspace.project.id} time={time}
              onOverview={() => { if (workspace.project) browseMeetings.current?.({ id: workspace.project.id, name: workspace.project.name, overview: true }); }}
              onOpen={(id, itemId) => void openHistory(id, true, false, itemId).catch(() => {})} disabled={disabled || followUpBusy} />}
          </> :
          lines.length === 0 && !gaps.length && !shots.frames.length && !hasInline && <div className="empty-transcript">
            <p>{phase === "live" ? t("Слушаем…") :
              phase === "stopping" ? t("Обрабатываем последние фразы…") :
              phase === "done" ? t("Речь не распознана.") : t("Реплики появятся во время встречи.")}</p>
          </div>}
          <TranscriptRows frames={shots.frames} openFrame={shots.open} lines={lines} gaps={gaps} pinnedId={pinned?.id} questionId={question?.id} onPin={pinReply} messages={timeline ? assistantMessages : undefined} startedAt={startedAt}
            phase={phase} blocked={phase === "done" && (postActionBusy || loadingMeeting)} onEdit={setEditingLine} time={time}
            results={results} onSave={saveResults} onOpenResults={openResults} onAddNote={addNote} onError={report} />
          </div>
        </div>
        {!readingRecap && awayFromBottom && (lines.length > 0 || timeline) && <FollowLatest label={timeline ? t("К концу ленты") : t("К последней реплике")} onClick={follow.returnToLatest} />}
        </div>
        {!timeline && <section className="quick-notes composer-surface" aria-label={t("Заметки встречи")}>
          {noteField}<div className="quick-notes-actions"><label className="composer-kind quick-notes-heading" htmlFor="meeting-notes">{t("Заметки")}</label>{noteStatus}</div>
        </section>}
      </section>

      <Assistant side={showSide ? { reveal: selection, message: pinned, question: question?.text, line: pinnedSource, onJump: jumpToEvidence, onReturn: returnReply } : undefined}
        status={agent} messages={assistantMessages} timeline={timeline} notes={noteField} noteLabel={noteStatus} phase={phase} enterToSend={preferences.enterToSend} replyTarget={latestRemote} sessionEpoch={sessionEpoch} note={note} onPrepared={id => { sessionId.current = id; noteSaved.current = note; setHasSession(true); }} onAddNote={addNote} onError={report} onOpenResults={openResults} />
    </main>
    <TranscriptEditor line={editingLine} sessionId={sessionId.current} blocked={phase !== "done" || postActionBusy} onClose={() => setEditingLine(null)} onEdited={value => { const next = linesRef.current.map(line => line.id === value.line.id ? value.line : line); linesRef.current = next; setLines(next); setResults(value.results); }} />
    {phase !== "done" && <Results value={results} lines={lines} phase={phase} agent={agent} busy={postActionBusy} hasProject={!!workspace.project} summaryText={[...assistantMessages].reverse().find(message => message.role === "assistant" && message.kind === "summary" && message.state === "done")?.text || ""} generating={assistantMessages.some(message => message.state === "streaming" && message.kind === "summary")} canGenerate={agent.state === "ready" && lines.length > 0} onGenerate={generateResults} onCancel={cancelSummary} onSave={saveResults} onJump={id => {
      setReviewOpen(false);
      requestAnimationFrame(() => jumpToEvidence(id));
    }} openSignal={resultsOpen} />}

    {status.state !== "ready" && <footer className="app-footer"><span className={"engine-status " + status.state} title={whisperStatusLabel(status, t)}><span className="status-dot" />{readyLabel}</span></footer>}
  </div>;
}
