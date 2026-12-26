import { memo, useMemo, type ComponentProps, type ReactNode } from "react";
import type { AssistantMessage, CaptureGap, MeetingFrame, TranscriptLine } from "../shared";
import { interruptionLabel } from "./capture-labels";
import { useI18n } from "./i18n";
import { LineMark, Speaker } from "./LineMark";
import { Reply } from "./Reply";
import { Button } from "./ui";

type Props = Omit<ComponentProps<typeof LineMark>, "line"> & {
  lines: TranscriptLine[];
  gaps?: CaptureGap[];
  messages?: AssistantMessage[];
  pinnedId?: string;
  questionId?: string;
  onPin?: (id: string) => void;
  startedAt: string;
  phase: string;
  blocked: boolean;
  onEdit: (line: TranscriptLine) => void;
  onAddNote: (text: string) => void;
  time: (ms: number) => string;
};

const Utterance = memo(function Utterance({ line, phase, blocked, onEdit, time, ...mark }: Omit<Props, "lines" | "messages" | "pinnedId" | "questionId" | "onPin" | "startedAt" | "onAddNote"> & {
  line: TranscriptLine;
}) {
  const { t } = useI18n();
  const marking = phase === "live" || phase === "paused";
  const stamp = time(line.startMs);
  return <article data-line-id={line.id} tabIndex={-1} className={"utterance " + line.source}>
    <time className="utterance-time">{stamp}</time>
    <div className="utterance-body">
      <div className="utterance-meta">
        {marking ? <LineMark line={line} {...mark} /> : <Speaker source={line.source} />}
        {line.editedAt && <span className="transcript-edited-label" title={t("Исходное распознавание сохранено")}>{t("Исправлено")}</span>}
        {phase === "done" && <Button size="compact" variant="text" className="transcript-edit-action" aria-label={t("Исправить реплику ") + stamp} disabled={blocked} onClick={() => onEdit(line)}>{t("Исправить")}</Button>}
      </div>
      <p data-arrival={marking || undefined}>{line.text}</p>
    </div>
  </article>;
});

// Manual exchanges have a wall-clock timestamp, not an evidence link.
function precedingLine(lines: TranscriptLine[], elapsed: number) {
  let lo = 0, hi = lines.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (lines[mid].startMs <= elapsed) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export const TranscriptRows = memo(function TranscriptRows({ frames, openFrame, lines, gaps, messages, pinnedId, questionId, onPin, startedAt, phase, blocked, onEdit, time,
  results, onSave, onError, onOpenResults, onAddNote }: Props & { frames: MeetingFrame[]; openFrame: (id: string) => void }) {
  const { t } = useI18n();
  const timeline = !!messages;
  // Keep the transcript elements stable while assistant tokens arrive.
  const rows = useMemo(() => lines.map(line => <Utterance key={line.id} line={line} time={time}
    phase={phase} blocked={blocked} onEdit={onEdit}
    results={results} onSave={onSave} onError={onError} onOpenResults={onOpenResults} />),
    [lines, phase, blocked, onEdit, time, results, onSave, onError, onOpenResults]);
  const positions = useMemo(() => timeline ? new Map(lines.map((line, i) => [line.id, i])) : null, [lines, timeline]);
  // Keep each burst together even when several speakers talk across it.
  const markers = useMemo(() => {
    const list: { first: MeetingFrame; count: number; index: number }[] = [];
    for (const frame of frames) {
      const last = list.at(-1);
      if (last && !last.first.still && !frame.still && !last.first.clipMs && !frame.clipMs && last.first.burst === frame.burst && (frame.burst || frame.atMs - last.first.atMs < 30000)) last.count++;
      else list.push({ first: frame, count: 1, index: precedingLine(lines, frame.atMs) });
    }
    return list;
  }, [frames, lines]);
  if (!gaps?.length && !messages?.length && !markers.length) return rows;

  const start = Date.parse(startedAt);
  const groups = new Map<number, ReactNode[]>();
  for (const { first, count, index } of markers) {
    const group = groups.get(index) ?? [];
    group.push(<Button key={"frame-" + first.id} className="frame-marker" icon={first.clipMs ? "clip" : "frames"} size="compact" variant="quiet"
      disabled={blocked} onClick={() => openFrame(first.id)}>
      {first.clipMs ? t("Клип ({seconds} с)", { seconds: Math.ceil(first.clipMs / 1000) }) :
        first.burst && count > 1 ? t("Серия кадров ({count})", { count }) : count > 1 ? t("Кадры ({count})", { count }) : t("Кадр экрана")}
      <time>{time(first.atMs)}</time>
    </Button>);
    groups.set(index, group);
  }
  messages?.forEach((message, i) => {
    const previous = messages[i - 1];
    // The generated instruction arrives before its reply in a separate event.
    if (message.role === "user" && message.origin === "reply") return;
    const target = message.replyToLineId ? positions?.get(message.replyToLineId) : undefined;
    const created = message.role === "assistant" && previous?.role === "user" ? previous.createdAt : message.createdAt;
    const index = target ?? (message.replyToLineId || message.kind === "summary" || !Number.isFinite(start)
      ? lines.length : precedingLine(lines, created - start));
    const group = groups.get(index) ?? [];
    if (message.id === pinnedId || message.id === questionId) return;
    group.push(<Reply key={"reply-" + message.id} inline message={message} onError={onError} onAddNote={onAddNote}
      onPin={onPin}
      corrected={target !== undefined && !!message.replyToLine && message.replyToLine.text !== lines[target].text} />);
    groups.set(index, group);
  });
  gaps?.forEach((gap, i) => {
    const index = precedingLine(lines, gap.startMs);
    const group = groups.get(index) ?? [];
    group.push(<div className="capture-gap" key={"gap-" + i}>
      <time>{time(gap.startMs)}{gap.endMs !== undefined && "–" + time(gap.endMs)}</time>
      <strong>{t("Пропуск в записи")}</strong><span>{t(interruptionLabel[gap.reason])}</span>
    </div>);
    groups.set(index, group);
  });
  const feed: ReactNode[] = [...(groups.get(-1) ?? [])];
  rows.forEach((row, i) => {
    feed.push(row);
    const replies = groups.get(i);
    if (replies) feed.push(...replies);
  });
  return feed.concat(groups.get(lines.length) ?? []);
});
