import { useCallback, useLayoutEffect, useRef, useState } from "react";

const BOTTOM_MARGIN = 24;

export function useTranscriptFollow(content: unknown, active = true) {
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const pinnedTop = useRef<number | null>(null);
  const animation = useRef<number | null>(null);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const cancelReturn = useCallback(() => {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
  }, []);

  const pin = useCallback(() => {
    const area = viewport.current;
    if (area) {
      area.scrollTo({ top: area.scrollHeight, behavior: "instant" });
      pinnedTop.current = area.scrollTop;
    }
    setAwayFromBottom(false);
  }, []);

  const followLatest = useCallback(() => {
    cancelReturn();
    following.current = true;
    pin();
  }, [cancelReturn, pin]);

  const onScroll = useCallback(() => {
    const area = viewport.current;
    if (!area || animation.current !== null) return;
    // A scroll event from pin() can arrive after text reflows but before ResizeObserver.
    // The reader has not moved if the viewport is still at the pinned position.
    if (following.current && area.scrollTop === pinnedTop.current) return;
    const away = area.scrollHeight - area.scrollTop - area.clientHeight > BOTTOM_MARGIN;
    pinnedTop.current = away ? null : area.scrollTop;
    following.current = !away;
    setAwayFromBottom(away);
  }, []);

  // Only an explicit return moves the viewport. Read the changing bottom on
  // each frame so new speech cannot restart or prolong the transition.
  const returnToLatest = useCallback(() => {
    const area = viewport.current;
    if (!area || matchMedia("(prefers-reduced-motion: reduce)").matches) return followLatest();
    if (animation.current !== null) return;
    following.current = false;
    const start = performance.now();
    const from = area.scrollTop;
    const step = (now: number) => {
      const progress = Math.max(0, (now - start) / 200);
      if (progress >= 1) return followLatest();
      const end = area.scrollHeight - area.clientHeight;
      area.scrollTop = end - (end - from) * (1 - progress) ** 3;
      animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }, [followLatest]);

  useLayoutEffect(() => {
    const area = viewport.current;
    if (!active || !area) return;
    const interrupt = (event: Event) => {
      if (animation.current === null) return;
      if (event instanceof KeyboardEvent && !["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) return;
      cancelReturn();
      onScroll();
    };
    // The trigger is outside the viewport and keeps focus on keyboard return.
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    for (const name of ["wheel", "pointerdown", "touchstart"]) area.addEventListener(name, interrupt, options);
    window.addEventListener("keydown", interrupt, options);
    return () => { cancelReturn(); listeners.abort(); };
  }, [active, cancelReturn, onScroll]);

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
    cancelReturn();
    following.current = false;
    line.focus({ preventScroll: true });
    const offset = line.getBoundingClientRect().top - area.getBoundingClientRect().top;
    const style = getComputedStyle(area);
    const inset = parseFloat(style.scrollPaddingTop) || 0;
    const bottom = parseFloat(style.scrollPaddingBottom) || 0;
    const center = Math.max(0, (area.clientHeight - inset - bottom - line.clientHeight) / 2);
    area.scrollTo({ top: area.scrollTop + offset - inset - center, behavior: "instant" });
    onScroll();
  }, [cancelReturn, onScroll]);

  return { viewport, body, awayFromBottom, followLatest, returnToLatest, jumpTo, onScroll };
}
