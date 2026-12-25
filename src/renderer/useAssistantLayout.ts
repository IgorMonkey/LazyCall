import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AssistantMessage, TranscriptLine } from "../shared";
import { useTranscriptFollow } from "./useTranscriptFollow";
import type { Layout } from "./AssistantLayout";
import { ONBOARDING_DISMISSED_KEY } from "./Onboarding";

const layoutKey = "lazycall.meeting-layout";

function initialLayout(): Layout {
  try {
    const saved = localStorage.getItem(layoutKey);
    if (saved === "side" || saved === "timeline" || saved === "split") return saved;
    return localStorage.getItem(ONBOARDING_DISMISSED_KEY) ? "split" : "timeline";
  } catch { return "timeline"; }
}

export function useAssistantLayout(assistantMessages: AssistantMessage[], lines: TranscriptLine[], sessionEpoch: number, preparing: boolean) {
  const [savedLayout, setSavedLayout] = useState(initialLayout);
  const [previewLayout, setPreviewLayout] = useState<Layout>();
  const layout = previewLayout ?? savedLayout;
  useEffect(() => {
    try { localStorage.setItem(layoutKey, savedLayout); }
    catch { /* The view can still be changed for this session. */ }
  }, [savedLayout]);
  // A deliberate selection lasts until another answer starts, including in history.
  const [selection, setSelection] = useState<{ epoch: number; id: string; latest?: string }>();
  const latestIndex = useMemo(() => {
    for (let i = assistantMessages.length - 1; i >= 0; i--) {
      if (assistantMessages[i].role === "assistant") return i;
    }
    return -1;
  }, [assistantMessages]);
  const latestId = assistantMessages[latestIndex]?.id;
  const selected = selection?.epoch === sessionEpoch && selection.latest === latestId ? selection.id : undefined;
  const sideIndex = layout !== "side" ? -1 : !selected || selected === latestId
    ? latestIndex : assistantMessages.findIndex(item => item.id === selected);
  const pinned = assistantMessages[sideIndex];
  const previous = assistantMessages[sideIndex - 1];
  const question = previous?.role === "user" && previous.origin !== "reply" && !pinned?.replyToLineId && pinned?.kind !== "summary" ? previous : undefined;
  const hasInline = layout !== "split" && assistantMessages.some(item =>
    item !== pinned && item !== question && !(item.role === "user" && item.origin === "reply"));
  const readingRecap = preparing && !hasInline;
  const follow = useTranscriptFollow(lines, !readingRecap);
  const { viewport: transcript, awayFromBottom } = follow;
  const sourceIdForReply = pinned?.replyToLineId;
  const pinnedSource = useMemo(() => sourceIdForReply
    ? lines.find(line => line.id === sourceIdForReply) : undefined, [sourceIdForReply, lines]);
  const visibleTop = (area: HTMLElement) => area.getBoundingClientRect().top + (parseFloat(getComputedStyle(area).scrollPaddingTop) || 0);
  const readingPosition = useRef<{ id: string; top: number } | null>(null);
  const changeLayout = useCallback((next: Layout, preview = false) => {
    setPreviewLayout(preview ? next : undefined);
    if (!preview) {
      setSavedLayout(next);
      if (next !== "side") setSelection(undefined);
    }
    if (layout === next) return;
    const area = transcript.current;
    if (area && awayFromBottom) {
      const top = visibleTop(area);
      const visible = Array.from(area.querySelectorAll<HTMLElement>("[data-line-id]")).find(row => row.getBoundingClientRect().bottom > top);
      if (visible) readingPosition.current = { id: visible.dataset.lineId!, top: visible.getBoundingClientRect().top - top };
    }
  }, [layout, transcript, awayFromBottom]);
  useLayoutEffect(() => {
    const position = readingPosition.current, area = transcript.current;
    readingPosition.current = null;
    if (!area || !position) return;
    const row = area.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(position.id)}"]`);
    if (row) area.scrollTop += row.getBoundingClientRect().top - visibleTop(area) - position.top;
  }, [layout, transcript]);
  const pinReply = useCallback((id: string) => {
    setSelection({ epoch: sessionEpoch, id, latest: latestId });
    changeLayout("side");
    requestAnimationFrame(() => document.getElementById("pinned-toggle")?.focus({ preventScroll: true }));
  }, [changeLayout, latestId, sessionEpoch]);
  const returnReply = () => {
    changeLayout("timeline");
    requestAnimationFrame(() => {
      const button = pinned && transcript.current?.querySelector<HTMLButtonElement>(
        `[data-reply-id="${CSS.escape(pinned.id)}"] .pin-reply`);
      (button || document.querySelector<HTMLButtonElement>(".layout-switch button"))?.focus();
    });
  };
  return { follow, readingRecap, hasInline, layout, savedLayout, changeLayout, pinReply, returnReply, pinned, pinnedSource, question, selection };
}
