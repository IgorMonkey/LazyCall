export type SourceRole = "self" | "remote";
export type FrameStatus = "saved" | "limit" | "skipped" | "off";
export const MAX_TASK_FRAMES = 10;
export const MAX_MEETING_FRAMES = 200;
export interface MeetingFrame { id: string; atMs: number; burst?: string }
export const FRAME_MAX_AGE_MS = 30_000;
export interface AppSettings { language: "ru" | "en" | "auto"; locale: "system" | "ru" | "en"; compute: "auto" | "cpu"; autoHints: boolean; autoSummary: boolean; screenContext: boolean; enterToSend: boolean; model: string; reasoningEffort: string; theme: "light" | "dark" | "system" }
export const DEFAULT_APP_SETTINGS: Readonly<AppSettings> = { language: "ru", locale: "system", compute: "auto", autoHints: false, autoSummary: true, screenContext: true, enterToSend: true, model: "", reasoningEffort: "default", theme: "system" };
export interface ProjectKnowledge {
  folder: { name: string; path: string; available: boolean; paused?: boolean; needsConfirmation?: boolean; copiesStale?: boolean } | null;
  brief: { text: string; generatedAt: string; fingerprint: string; stale: boolean; files: string[]; repositoryFiles?: string[] } | null;
  pendingFolder?: { token: string; path: string; shared: boolean };
}
export interface ProjectAnalysisProgress { stage: "starting" | "reading" | "analyzing" | "writing"; filesRead: number }
export interface CodexIntegration { enabled: boolean; prepared: boolean }
export interface CodexMeetingRequest {
  sessionId: string; destination: "new" | "existing"; title: string; locale: "ru" | "en";
}
export interface CodexMeetingDraft { directory: string; prompt: string }
export interface ApiProfile { endpoint: string; model: string }
export interface AppSettings {
  speechModel?: "bundled" | "base";
  weeklyReport?: boolean;
  // Absent on older installations. Codex keeps its own model and reasoning preferences.
  api?: ApiProfile;
  useApi?: boolean;
}
export interface SpeechModelStatus {
  state: "missing" | "downloading" | "installed" | "invalid" | "error";
  received: number;
  size: number;
  error?: "space" | "network" | "integrity" | "storage";
}
export interface WeeklyPayload {
  weekOf: string;
  launched: boolean;
  savedMeeting: boolean;
  secondMeeting: boolean;
  reviewed: boolean;
  taskExported: boolean;
}
export interface SettingsSnapshot {
  values: AppSettings;
  dataDirectory: string;
  weekly?: { available: boolean; payload: WeeklyPayload | null; storageError?: boolean };
}
export interface UpdateStatus { state: "unconfigured" | "idle" | "checking" | "available" | "downloading" | "downloaded" | "error"; currentVersion: string; version?: string; percent?: number; transferred?: number; total?: number; message?: string }
export interface AgentStatus { state: "disconnected" | "connecting" | "login" | "ready" | "error"; label: string; model?: string; api?: boolean }
export interface AgentModel { id: string; name: string; description: string; isDefault: boolean; reasoningEfforts: string[]; defaultReasoningEffort: string }
export interface AssistantContext { projectName: string; repository: "connected" | "unavailable" | "none"; brief: boolean; documents: number }
export interface AssistantMessage { id: string; role: "user" | "assistant"; text: string; state: "streaming" | "done" | "error"; kind: "answer" | "research" | "summary"; createdAt: number; replyToLineId?: string; replyToLine?: TranscriptLine; origin?: "user" | "reply"; progress?: ProjectAnalysisProgress; context?: AssistantContext }
export interface AssistantRequest { automatic?: boolean; text: string; mode: "answer" | "research" | "summary"; webSearch: boolean; note?: string; replyToLineId?: string }
export interface ContextFile { id: string; name: string; bytes: number; relativePath?: string }
export interface ContextFolderFile { id: string; name: string; bytes: number; recommended?: boolean; reason?: string; changed?: boolean }
export interface ContextFolderPreview { id: string; name: string; files: ContextFolderFile[]; maxFiles: number; maxBytes: number; truncated: boolean; selectedIds?: string[]; requiresConfirmation?: boolean }
export interface ProjectContext { goal: string; files: ContextFile[] }
export interface Project { id: string; name: string; description: string; createdAt: string; updatedAt: string }
export interface ProjectInput { name: string; description: string }
export interface WorkspaceSnapshot { project: Project | null; context: ProjectContext }
export interface ResultItem { id: string; type: "decision" | "task" | "question"; text: string; evidenceIds: string[]; status: "draft" | "confirmed" | "rejected"; author: "user" | "assistant"; assignee: string; dueDate: string; evidenceStale?: boolean }
export interface MeetingResults { sessionId: string; revision: number; items: ResultItem[]; transcriptStale?: boolean }
export interface ProjectRecapItem extends Pick<ResultItem, "id" | "type" | "text" | "assignee" | "dueDate"> {
  sessionId: string;
  revision?: number;
  handled?: boolean;
  title: string;
  startedAt: string;
  evidence: Pick<TranscriptLine, "id" | "text" | "startMs">[];
}
export interface ProjectRecap { projectId: string; items: ProjectRecapItem[] }
export interface RecapChange { projectId: string; sessionId: string; itemId: string; revision: number; handled: boolean }
export interface MeetingSummary { id: string; startedAt: string; endedAt?: string; title: string; interrupted: boolean; projectId?: string; projectName?: string }
export interface MeetingStorageUsage { journalBytes: number; frameBytes: number; skipped: number }
export type MeetingDeletion = "deleted" | "busy" | "unsafe" | "partial";
export const captureInterruptions = ["microphone", "audio", "window", "output", "sleep"] as const;
export type CaptureInterruption = typeof captureInterruptions[number];
export interface CaptureGap { reason: CaptureInterruption; startMs: number; endMs?: number }
export interface MeetingSnapshot { meeting: MeetingSummary; lines: TranscriptLine[]; note: string; messages: AssistantMessage[]; goal: string; results: MeetingResults; gaps?: CaptureGap[] }
export interface WindowSource { id: string; name: string; thumbnail: string }
export interface TranscriptLine {
  id: string;
  source: SourceRole;
  startMs: number;
  endMs: number;
  text: string;
  originalText?: string;
  editedAt?: string;
}
export interface WhisperStatus {
  state: "missing" | "loading" | "ready" | "error";
  label: string;
  backend: "CPU" | "CUDA" | null;
  pending?: number;
  oldestQueuedAt?: number;
  dropped?: number;
}
export interface MeetingState {
  id: string;
  lines: TranscriptLine[];
  note: string;
  startedAt: string;
}
export interface HealthEvent { message: string; severity: "info" | "error" }
export interface CompactShortcuts { toggle: string; reply: string; toggleRegistered: boolean; replyRegistered: boolean }
export interface CompactSnapshot { phase: "idle" | "live" | "paused" | "done"; interruption?: CaptureInterruption; theme: AppSettings["theme"]; /** Optional while older main-process snapshots are still supported. */ locale?: AppSettings["locale"]; agent: AgentStatus; target: TranscriptLine | null; answer: AssistantMessage | null; answerTarget: TranscriptLine | null; busy: boolean; error: string; shortcuts: CompactShortcuts }
export interface CompactApi {
  snapshot(): Promise<CompactSnapshot>;
  onSnapshot(fn: (value: CompactSnapshot) => void): () => void;
  ask(): Promise<void>;
  cancel(): Promise<void>;
  showMain(): Promise<void>;
  hide(): Promise<void>;
  copyAnswer(): Promise<void>;
  openLink(url: string): Promise<void>;
}
export interface DesktopApi {
  codexRuntime(): Promise<{ source: "bundled" | "installed" | "missing"; executable: string | null; version: string | null; error?: string }>;
  refreshCodexRuntime(): ReturnType<DesktopApi["codexRuntime"]>;
  chooseCodexRuntime(): ReturnType<DesktopApi["codexRuntime"]>;
  installCodexInstructions(): Promise<void>;
  updateStatus(): Promise<UpdateStatus>;
  checkForUpdates(): Promise<UpdateStatus>;
  downloadUpdate(): Promise<void>;
  installUpdate(): Promise<void>;
  onUpdateStatus(fn: (status: UpdateStatus) => void): () => void;
  showCompact(): Promise<void>;
  projectKnowledge(): Promise<ProjectKnowledge>;
  projectRecap(projectId: string): Promise<ProjectRecap>;
  setRecapHandled(change: RecapChange): Promise<void>;
  connectRepository(confirmationToken?: string): Promise<ProjectKnowledge | null>;
  pauseRepository(paused: boolean): Promise<ProjectKnowledge>;
  disconnectRepository(): Promise<ProjectKnowledge>;
  refreshContextFolder(): Promise<ContextFolderPreview>;
  suggestContextFiles(previewId: string, topic: string): Promise<ContextFolderPreview>;
  editTranscript(value: { sessionId: string; lineId: string; text: string; expectedText: string }): Promise<{ line: TranscriptLine; results: MeetingResults }>;
  onTranscriptEdited(fn: (value: { sessionId: string; line: TranscriptLine; results: MeetingResults }) => void): () => void;
  setCapturePaused(paused: boolean, sessionId?: string, reason?: CaptureInterruption): Promise<void>;
  onCaptureGap(fn: (value: { sessionId: string; gap: CaptureGap }) => void): () => void;
  analyzeProject(): Promise<ProjectKnowledge>;
  onProjectAnalysisProgress(fn: (progress: ProjectAnalysisProgress) => void): () => void;
  cancelProjectAnalysis(): Promise<void>;
  saveProjectBrief(text: string): Promise<ProjectKnowledge>;
  codexIntegration(): Promise<CodexIntegration>;
  prepareCodexIntegration(): Promise<CodexIntegration>;
  connectCodexIntegration(): Promise<CodexIntegration>;
  disconnectCodexIntegration(): Promise<CodexIntegration>;
  agentModels(): Promise<AgentModel[]>;
  listProjects(): Promise<Project[]>;
  workspace(): Promise<WorkspaceSnapshot>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project>;
  selectProject(id: string | null): Promise<WorkspaceSnapshot>;
  meetingResults(): Promise<MeetingResults>;
  saveMeetingResults(value: MeetingResults): Promise<MeetingResults>;
  onMeetingResults(fn: (value: MeetingResults) => void): () => void;
  agentStatus(): Promise<AgentStatus>;
  agentConnect(): Promise<AgentStatus>;
  agentLogin(): Promise<void>;
  agentLogout(): Promise<void>;
  agentAsk(request: AssistantRequest): Promise<{requestId: string; sessionId: string}>;
  agentCancel(requestId: string): Promise<void>;
  agentMessages(): Promise<AssistantMessage[]>;
  onAgentStatus(fn: (status: AgentStatus) => void): () => void;
  onAssistantMessage(fn: (message: AssistantMessage) => void): () => void;
  projectContext(): Promise<ProjectContext>;
  setGoal(goal: string): Promise<ProjectContext>;
  addContextFiles(): Promise<ProjectContext>;
  previewContextFolder(): Promise<ContextFolderPreview | null>;
  importContextFolder(previewId: string, fileIds: string[], confirmed?: boolean): Promise<ProjectContext>;
  removeContextFile(id: string): Promise<ProjectContext>;
  listMeetings(): Promise<MeetingSummary[]>;
  interruptedMeeting(): Promise<Pick<MeetingSummary, "id" | "startedAt"> | null>;
  dismissInterrupted(id: string): Promise<void>;
  meetingStorage(): Promise<MeetingStorageUsage>;
  deleteMeeting(id: string): Promise<MeetingDeletion>;
  openMeeting(id: string): Promise<MeetingSnapshot>;
  openLink(url: string): Promise<void>;
  copyText(text: string, reviewedSession?: string): Promise<void>;
  reviewSelection(sessionId: string): void;
  settings(): Promise<SettingsSnapshot>;
  supportReport(): Promise<string>;
  saveSettings(values: AppSettings, apiKey?: string): Promise<AppSettings>;
  speechModelStatus(): Promise<SpeechModelStatus>;
  downloadSpeechModel(): Promise<void>;
  cancelSpeechModel(): Promise<void>;
  removeSpeechModel(): Promise<void>;
  apiEndpoint(endpoint: string): Promise<{ endpoint: string; local: boolean; configured: boolean }>;
  removeApiKey(endpoint: string): Promise<void>;
  openDataFolder(): Promise<void>;
  windows(): Promise<WindowSource[]>;
  prepareMicrophone(checkSource?: string): Promise<string>;
  finishMicrophone(token: string): Promise<void>;
  selectWindow(id: string, recoveringSession?: string): Promise<void>;
  whisperStatus(): Promise<WhisperStatus>;
  start(): Promise<{ sessionId: string; startedAt: string; results: MeetingResults }>;
  stop(completedSession?: string): Promise<void>;
  audio(source: SourceRole, startMs: number, endMs: number, pcm: ArrayBuffer, sessionId?: string): void;
  frame(dataUrl: string, atMs: number, sessionId?: string, burst?: string): void;
  onFrameStatus(fn: (value: { sessionId: string; atMs: number; status: FrameStatus; id?: string; burst?: string }) => void): () => void;
  listFrames(sessionId: string): Promise<MeetingFrame[]>;
  readFrame(sessionId: string, id: string): Promise<string>;
  health(message: string, severity?: "info" | "error"): void;
  note(text: string, sessionId: string): Promise<void>;
  export(): Promise<boolean>;
  saveTaskMarkdown(text: string, reviewedSession?: string): Promise<boolean>;
  openTaskInCodex(markdown: string, locale: "ru" | "en", sessionId?: string, frameIds?: string[]): Promise<string>;
  saveTaskBundle(markdown: string, locale: "ru" | "en", sessionId: string, frameIds: string[]): Promise<string | null>;
  taskTitleCollision(sessionId: string, locale: "ru" | "en"): Promise<boolean>;
  continueInCodex(request: CodexMeetingRequest): Promise<CodexMeetingDraft>;
  openCodexThread(id: string): Promise<void>;
  onTranscript(fn: (line: TranscriptLine) => void): () => void;
  onStatus(fn: (state: WhisperStatus) => void): () => void;
  onHealth(fn: (event: HealthEvent) => void): () => void;
  onCaptureStop(fn: () => void): () => void;
}
