import { useCallback, useLayoutEffect, useRef, useState } from "react";

const BOTTOM_MARGIN = 24;

export function useTranscriptFollow(content: unknown, active = true) {
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const pinnedTop = useRef<number | null>(null);
  const [awayFromBottom, setAwayFromBottom] = useState(false);

  const pin = useCallback(() => {
    const area = viewport.current;
    if (area) {
      area.scrollTo({ top: area.scrollHeight, behavior: "instant" });
      pinnedTop.current = area.scrollTop;
    }
    setAwayFromBottom(false);
  }, []);

  const followLatest = useCallback(() => {
    following.current = true;
    pin();
  }, [pin]);

  const onScroll = useCallback(() => {
    const area = viewport.current;
    if (!area) return;
    // A scroll event from pin() can arrive after text reflows but before ResizeObserver.
    // The reader has not moved if the viewport is still at the pinned position.
    if (following.current && area.scrollTop === pinnedTop.current) return;
    const away = area.scrollHeight - area.scrollTop - area.clientHeight > BOTTOM_MARGIN;
    pinnedTop.current = away ? null : area.scrollTop;
    following.current = !away;
    setAwayFromBottom(away);
  }, []);

  useLayoutEffect(() => {
    // Smooth scrolling emits intermediate scroll events away from the bottom.
    // Pin synchronously so those events cannot turn following off on new speech.
    if (active && following.current) pin();
  }, [content, pin, active]);

  useLayoutEffect(() => {
    const area = viewport.current;
    const contents = body.current;
    if (!active || !area || !contents) return;
    const observer = new ResizeObserver(() => {
      if (following.current) pin();
      else onScroll();
    });
    observer.observe(area);
    observer.observe(contents);
    return () => observer.disconnect();
  }, [pin, onScroll, active]);

  const jumpTo = useCallback((lineId: string) => {
    const area = viewport.current;
    const line = area?.querySelector<HTMLElement>(`[data-line-id="${CSS.escape(lineId)}"]`);
    if (!area || !line) return;
    following.current = false;
    line.focus({ preventScroll: true });
    const offset = line.getBoundingClientRect().top - area.getBoundingClientRect().top;
    const style = getComputedStyle(area);
    const inset = parseFloat(style.scrollPaddingTop) || 0;
    const bottom = parseFloat(style.scrollPaddingBottom) || 0;
    const center = Math.max(0, (area.clientHeight - inset - bottom - line.clientHeight) / 2);
    area.scrollTo({ top: area.scrollTop + offset - inset - center, behavior: "instant" });
    onScroll();
  }, [onScroll]);

  return { viewport, body, awayFromBottom, followLatest, jumpTo, onScroll };
}
