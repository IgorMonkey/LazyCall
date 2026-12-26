import { useEffect, useMemo, useRef, useState } from "react";
import type { AgentStatus, AssistantMessage, AssistantRequest, TranscriptLine } from "../shared";
import { Button, FollowLatest, Icon, TextArea } from "./ui";
import { PinnedReply, type SideAnswer } from "./PinnedReply";
import { Reply } from "./Reply";
import { useTranscriptFollow } from "./useTranscriptFollow";
import { useI18n } from "./i18n";

const timestamp = (ms: number) => String(Math.floor(ms / 60000)).padStart(2, "0") + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
export function Assistant({ side, status, messages, timeline, notes, noteLabel, phase, enterToSend, replyTarget, sessionEpoch, note, onPrepared, onAddNote, onError, onOpenResults }: {
  side?: SideAnswer; status: AgentStatus; messages: AssistantMessage[]; timeline: boolean; notes: React.ReactNode; noteLabel: React.ReactNode; phase: string; enterToSend: boolean; replyTarget?: TranscriptLine; sessionEpoch: number; note: string; onPrepared: (sessionId: string) => void; onAddNote: (text: string) => void; onError: (text: string) => void; onOpenResults: () => void;
}) {
  const { locale, t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [writingNote, setWritingNote] = useState(false);
  const currentEpoch = useRef(sessionEpoch);
  currentEpoch.current = sessionEpoch;
  const { viewport: area, body, awayFromBottom, followLatest, returnToLatest, onScroll } = useTranscriptFollow(messages, !timeline);
  const streamingMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].state === "streaming") return messages[i];
  }, [messages]);
  const streaming = !!streamingMessage;
  const cancelId = streamingMessage?.id;
  const busy = sending || streaming;
  const ready = status.state === "ready";
  useEffect(() => { setWritingNote(false); setPrompt(""); setSending(false); followLatest(); }, [sessionEpoch, followLatest]);
  const ask = async (mode: AssistantRequest["mode"], defaultText?: string, replyToLineId?: string) => {
    const text = defaultText || prompt.trim();
    if (busy || !ready || (mode !== "summary" && !text)) return;
    const requestEpoch = currentEpoch.current;
    setSending(true);
    try {
      const result = await window.callme.agentAsk({ text: mode === "summary" ? (locale === "en" ? "Summarize the meeting: decisions, open questions and next steps." : "Подведи итоги встречи: решения, открытые вопросы и следующие шаги.") : text, mode, webSearch: mode === "research", note, ...(replyToLineId ? { replyToLineId } : {}) });
      if (requestEpoch !== currentEpoch.current) return;
      onPrepared(result.sessionId);
      if (mode !== "summary" && !defaultText) setPrompt("");
      followLatest();
    } catch (e) { onError(e instanceof Error ? e.message : String(e)); }
    finally { if (requestEpoch === currentEpoch.current) setSending(false); }
  };
  const connect = async () => {
    if (status.api) { window.dispatchEvent(new CustomEvent("callme:open-settings", { detail: { tab: "assistant" } })); return; }
    setConnecting(true);
    try { if (status.state === "login") await window.callme.agentLogin(); else { const result = await window.callme.agentConnect(); if (result.state === "login") await window.callme.agentLogin(); } }
    catch (e) { onError(e instanceof Error ? e.message : String(e)); }
    finally { setConnecting(false); }
  };
  const inCall = phase === "live" || phase === "paused";
  const wantsSuggestion = !prompt.trim() && inCall;
  const canSuggest = !!replyTarget && inCall;
  const shortcut = enterToSend ? "Enter" : "Ctrl+Enter";
  const entry = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const suggestReply = () => {
    if (!canSuggest) return;
    // The trigger becomes Stop during the request. Keep the current draft within reach.
    question.current?.focus({ preventScroll: true });
    void ask("answer", locale === "en" ? "Suggest a reply to the selected participant message." : "Предложи ответ на выбранную реплику собеседника.", replyTarget.id);
  };
  const submitQuestion = () => {
    if (wantsSuggestion) suggestReply();
    else void ask("answer");
  };
  const promptField = <TextArea ref={question} id="assistant-question" aria-label={phase === "done" ? t("Вопрос по записи") : t("askQuestion")} placeholder={phase === "done" ? t("Например: что уточнить по итогам?") : t("Например: что уточнить про сроки?")} value={prompt} maxLength={12000} rows={timeline ? 1 : 2} disabled={!ready} readOnly={busy} onChange={event => setPrompt(event.target.value)} onKeyDown={event => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || (!enterToSend && !event.ctrlKey && !event.metaKey)) return;
    event.preventDefault();
    if (!event.repeat) submitQuestion();
  }} />;
  const search = status.api ? <Button variant="text" size="compact" onClick={() => void connect()} title={status.model}>API</Button> :
    ready && prompt.trim() && !busy ? <Button variant="quiet" className="search-web" icon="globe" size="compact"
      aria-description={t("Отправить этот вопрос с поиском в интернете")} title={t("Отправить этот вопрос с поиском в интернете")} onClick={() => void ask("research")}>{t("searchWeb")}</Button> : null;
  const cancel = <Button key="cancel" size="compact" icon="stop" disabled={!cancelId} onClick={() => cancelId && void window.callme.agentCancel(cancelId).catch(e => onError(String(e)))}>{t("stop")}</Button>;
  const send = <Button key="send" type={timeline ? "button" : "submit"} onClick={timeline ? submitQuestion : undefined} variant="primary" size="compact" disabled={!ready || !prompt.trim()} title={shortcut}>{t("send")}</Button>;
  const suggestHint = replyTarget ? t("Короткий ответ на последнюю реплику собеседника") : t("Дождитесь реплики собеседника");
  const suggest = <Button key="suggest" variant="primary" size="compact" disabled={!ready || !canSuggest || busy} onClick={suggestReply} title={suggestHint}>{t("suggestAnswer")}</Button>;
  const action = busy ? cancel : wantsSuggestion ? suggest : send;
  const quickReply = canSuggest && !wantsSuggestion && !busy && <Button className="reply-to-speaker" variant="quiet" icon={timeline ? "assistant" : undefined} size="compact"
    title={suggestHint} onClick={suggestReply}>{t("suggestAnswer")}</Button>;
  const login = <>
    <p>{status.state === "connecting" ? t("Подключаем помощника…") : status.api ? status.label : t("Войдите через ChatGPT, чтобы получать подсказки.")}</p>
    {status.state !== "connecting" && <Button size="compact" loading={connecting} onClick={() => void connect()}>{t(status.api ? "Настроить API" : "signInChatGPT")}</Button>}
    {!status.api && status.state === "error" && <p className="assistant-failure" role="alert">{status.label}</p>}
    <p className="assistant-privacy">{status.api ? t("API использует только текст встречи. Файлы и кадры останутся на компьютере.") : t("Для подсказок Codex получает фрагменты встречи, заметки и нужные материалы. Кадр окна передаётся, если это включено. Расшифровка работает без входа.")}</p>
  </>;
  const switchMode = (noteMode: boolean) => {
    setWritingNote(noteMode);
    requestAnimationFrame(() => entry.current?.querySelector<HTMLTextAreaElement>("textarea:enabled")?.focus());
  };
  const failed = side?.message?.state === "error" ? side.message : undefined;
  const retry = failed && ready && !(status.api && failed.kind === "research") && failed.kind !== "summary" && (side?.line || side?.question)
    ? () => void ask(failed.kind, side.question || side.line?.text, side.line?.id) : undefined;
  if (timeline) return <>
    {side && <PinnedReply key={sessionEpoch} {...side} time={timestamp} retry={retry} busy={busy} onAddNote={onAddNote} onError={onError} />}
    <section className="timeline-composer" aria-label={t("assistant")}>
    <div className="timeline-entry composer-surface" ref={entry}>
      {writingNote ? notes : !ready && !busy ? <div className="assistant-empty">{login}</div> : promptField}
      <div className="timeline-tools">
        <div className="timeline-modes">
          <Button variant="quiet" size="compact" aria-pressed={!writingNote} onClick={() => switchMode(false)}>{t("Вопрос")}</Button>
          <Button variant="quiet" size="compact" aria-pressed={writingNote} onClick={() => switchMode(true)}>{t("Заметка")}</Button>
        </div>
        {writingNote ? noteLabel : ready ? search : null}
        <div className="timeline-action">
          {busy ? cancel : ready && (writingNote ? canSuggest && suggest : <>
            {quickReply}
            {(wantsSuggestion ? canSuggest : !!prompt.trim()) && <kbd aria-hidden="true">{shortcut}</kbd>}
            {action}
          </>)}
        </div>
      </div>
    </div>
  </section></>;
  return <section className="assistant-pane" aria-label={t("assistant")}>
    <div className="pane-header"><h2 className="assistant-title" data-waiting={streaming && !streamingMessage.text || undefined}><Icon name="assistant" />{t("assistant")}</h2>{phase !== "done" && <Button size="compact" variant="quiet" onClick={onOpenResults} title={t("Решения, задачи и открытые вопросы")}>{t("meetingResults")}</Button>}</div>
    <div className="assistant-history">
      {!ready && messages.length > 0 && <p className="composer-status" role="status">{t("Помощник не подключён. ")}<Button variant="text" size="compact" loading={connecting} disabled={status.state === "connecting"} onClick={() => void connect()}>{t(status.api ? "Настроить API" : "signInChatGPT")}</Button></p>}
    {ready && phase !== "done" && replyTarget && <div className="assistant-toolbar"><div className="assistant-reply-target" title={replyTarget.text}><time>{timestamp(replyTarget.startMs)}</time><span className="assistant-reply-excerpt">{replyTarget.text}</span></div>{quickReply}</div>}
    <div className="assistant-messages" ref={area} onScroll={onScroll} aria-live="polite" aria-relevant="additions text"><div ref={body}>
      {messages.length === 0 && <div className="assistant-empty">
        {ready ? <p>{phase === "done" ? t("Задайте вопрос по записи или откройте итоги встречи.") : t("Здесь появится вариант ответа собеседнику.")}</p> : login}
      </div>}
      {messages.map(message => message.role === "user" && message.origin === "reply" ? null : <Reply key={message.id} message={message} onError={onError} onAddNote={onAddNote} />)}</div>
    </div>
    {awayFromBottom && messages.length > 0 && <FollowLatest label={t("К последнему ответу")} onClick={returnToLatest} />}
    </div>
    <form className="assistant-composer composer-surface" onSubmit={event => { event.preventDefault(); submitQuestion(); }}>
      {promptField}
      <div className="composer-actions">
        <label className="composer-kind composer-label" htmlFor="assistant-question">{t("Вопрос")}</label>
        {search}
        {action}
      </div>
    </form>
  </section>;
}
