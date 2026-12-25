import { useEffect, useState } from "react";
import type { CompactSnapshot, TranscriptLine } from "../shared";
import { MessageText } from "./MessageText";
import { ReplyText } from "./ReplyText";
import { Button, FollowLatest } from "./ui";
import { useTheme } from "./theme";
import { useTranscriptFollow } from "./useTranscriptFollow";
import { assistantActivity } from "./assistant-activity";
import { useI18n } from "./i18n";
import { BrandMark, BrandWordmark } from "./BrandMark";
import { interruptionLabel } from "./capture-labels";
import "./compact.css";

const api = () => window.callmeCompact;
const timestamp = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

function Quote({ line, title, live }: { line: TranscriptLine; title: string; live?: boolean }) {
  return <section className="compact-quote" aria-label={title}>
    <p className="compact-eyebrow"><span>{title}</span><time>{timestamp(line.startMs)}</time></p>
    <p key={line.id} data-arrival={live || undefined}>{line.text}</p>
  </section>;
}

function EmptyState({ value }: { value: CompactSnapshot }) {
  const { t } = useI18n();
  if (value.error) return <p className="compact-state compact-state-error" role="alert">{t(value.error)}</p>;
  if (value.phase === "idle") return <p className="compact-state">{t("Start recording in the main window — suggestions will appear here.")}</p>;
  if (value.phase === "paused") return <p className="compact-state">{t("Recording is paused. Resume it to request a suggestion.")}</p>;
  if (value.phase === "done") return <p className="compact-state">{t("Recording is finished. Open LazyCall to view results and continue.")}</p>;
  if (value.agent.state !== "ready") return <p className="compact-state">{t("A suggestion will be available after the assistant connects.")}</p>;
  return <p className="compact-state">{t("Waiting for a participant message to suggest an answer.")}</p>;
}

export function Compact() {
  const { setPreference, t } = useI18n();
  const [snapshot, setSnapshot] = useState<CompactSnapshot | null>(null);
  const [requestError, setRequestError] = useState("");
  const [requesting, setRequesting] = useState(false);
  const follow = useTranscriptFollow(snapshot?.answer);
  useTheme(snapshot?.theme ?? "system");

  useEffect(() => {
    let active = true;
    let receivedUpdate = false;
    const receive = (value: CompactSnapshot) => { if (active) { setSnapshot(value); setPreference(value.locale ?? "system"); setRequestError(""); } };
    const off = api().onSnapshot(value => { receivedUpdate = true; receive(value); });
    void api().snapshot().then(value => { if (!receivedUpdate) receive(value); }).catch(() => { if (active && !receivedUpdate) setRequestError("Не удалось получить состояние LazyCall."); });
    return () => { active = false; off(); };
  }, []);

  const state = snapshot;
  const actionEnabled = !!state && state.phase === "live" && state.agent.state === "ready" && !!state.target && !state.busy && !requesting;
  const canCancel = !!state?.busy && state.answer?.state === "streaming";
  const ask = async () => {
    if (!actionEnabled) return;
    setRequesting(true); setRequestError("");
    try { await api().ask(); }
    catch (error) { setRequestError(error instanceof Error ? error.message : "Не удалось запросить подсказку."); }
    finally { setRequesting(false); }
  };
  const cancel = async () => {
    if (!state?.busy) return;
    setRequestError("");
    try { await api().cancel(); }
    catch (error) { setRequestError(error instanceof Error ? error.message : "Не удалось остановить ответ."); }
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); void api().hide(); return; }
      if (event.key === "Enter" && event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && actionEnabled) { event.preventDefault(); void ask(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [actionEnabled]);

  return <main className="compact" aria-label={t("LazyCall suggestions")}>
    <header className="compact-header">
      <div className="compact-brand"><BrandMark /><strong aria-label="LazyCall"><BrandWordmark /></strong></div>
      <div className="compact-navigation">
        {follow.awayFromBottom && <FollowLatest label={t("showLatestAnswer")} onClick={follow.returnToLatest} />}
        <Button size="compact" variant="quiet" onClick={() => void api().showMain()}>{t("openLazyCall")}</Button>
      </div>
    </header>
    {state?.interruption && <p className="compact-state compact-state-error" role="alert">{t(interruptionLabel[state.interruption])}. {t("Откройте LazyCall, чтобы продолжить запись.")}</p>}
    <div ref={follow.viewport} className="compact-content" onScroll={follow.onScroll}>
      <div ref={follow.body} className="compact-content-body">
        {state && !state.interruption && <p className="compact-agent" role="status">{t(state.agent.label)}</p>}
        {!state ? <p className="compact-state">{t("Connecting meeting state…")}</p> : <>
        {state.target && <Quote line={state.target} title={t("lastMessage")} live={state.phase === "live" || state.phase === "paused"} />}
        {state.answer && <section className="compact-answer" aria-live={state.answer.state === "streaming" ? "polite" : undefined}>
          <div className="compact-answer-heading"><p className="compact-eyebrow">{state.answerTarget ? t("Answer at {time}", { time: timestamp(state.answerTarget.startMs) }) : t("assistantAnswer")}</p>{state.answer.state === "streaming" && <span className="activity-label" role="status">{assistantActivity(state.answer, t)}</span>}</div>
          {state.answerTarget && state.answerTarget.id !== state.target?.id && <Quote line={state.answerTarget} title={t("replyForThis")} />}
          <ReplyText key={state.answer.id} message={state.answer}>
            {state.answer.text ? <MessageText text={state.answer.text} openLink={url => api().openLink(url)} /> : state.answer.state === "streaming" ? null : <p>{t("Ответ без текста.")}</p>}
          </ReplyText>
          {state.answer.state === "done" && state.answer.text && <Button size="compact" variant="quiet" onClick={() => void api().copyAnswer().catch(() => setRequestError(t("Could not copy the answer.")))}>{t("copy")}</Button>}
        </section>}
        {!state.interruption && (!state.target || state.phase !== "live" || state.agent.state !== "ready" || !!state.error) ? <EmptyState value={state} /> : null}
        {requestError && <p className="compact-state compact-state-error" role="alert">{t(requestError)}</p>}
        </>}
      </div>
    </div>
    <div className="compact-actions">
      {canCancel ? <Button size="compact" icon="stop" onClick={() => void cancel()}>{t("stop")}</Button> : <Button size="compact" variant="primary" disabled={!actionEnabled} loading={requesting || !!state?.busy} onClick={() => void ask()}>{state?.busy ? t("Assistant is busy") : t("suggestAnswer")}</Button>}
    </div>
    {state && <footer className="compact-shortcuts">{state.shortcuts.toggleRegistered ? t("{key} — show or hide", { key: state.shortcuts.toggle }) : t("{key} — unavailable or occupied", { key: state.shortcuts.toggle })}; {state.shortcuts.replyRegistered ? t("{key} — suggest answer", { key: state.shortcuts.reply }) : t("{key} — unavailable or occupied", { key: state.shortcuts.reply })}. {t("Escape — hide window.")}</footer>}
  </main>;
}
