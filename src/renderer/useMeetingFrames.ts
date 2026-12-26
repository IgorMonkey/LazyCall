import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { MAX_MEETING_FRAMES, type MeetingFrame } from "../shared";
import type { Capture } from "./capture";

export function useMeetingFrames(session: RefObject<string>, capture: RefObject<Capture | null>, epoch: number,
  phase: string, enabled: boolean) {
  const [frames, setFrames] = useState<MeetingFrame[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [viewing, open] = useState<string>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, retry] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const active = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = useCallback(() => {
    clearInterval(timer.current);
    active.current = null;
    setRemaining(0);
  }, []);
  const available = phase === "live" && enabled && frames.length < MAX_MEETING_FRAMES;
  useLayoutEffect(() => {
    if (!available) stop();
    return stop;
  }, [epoch, available, stop]);

  const toggle = () => {
    if (active.current) return stop();
    if (!available) return;
    const token = crypto.randomUUID();
    const start = performance.now();
    active.current = token;
    const tick = () => {
      if (active.current !== token) return;
      const left = 10 - Math.round((performance.now() - start) / 1000);
      if (left <= 0) return stop();
      setRemaining(left);
      capture.current?.snapshot(token);
    };
    timer.current = setInterval(tick, 1000);
    tick();
  };

  useLayoutEffect(() => {
    setFrames([]);
    setSelected([]);
    open(undefined);
    setLoadError(false);
  }, [epoch]);
  // The journal is authoritative after Finish, including any last in-flight save.
  useEffect(() => {
    if (phase !== "done" || !session.current || !window.callme.listFrames) return;
    const id = session.current;
    let cancelled = false;
    setLoadError(false);
    void window.callme.listFrames(id).then(list => {
      if (!cancelled && session.current === id) setFrames(list);
    }).catch(() => { if (!cancelled && session.current === id) setLoadError(true); });
    return () => { cancelled = true; };
  }, [phase, session, epoch, attempt]);
  const saved = useCallback((frame: MeetingFrame) => setFrames(previous => [...previous, frame]), []);
  return { frames, selected, setSelected, viewing, open, saved, loadError, reload: () => retry(n => n + 1),
    active, remaining, toggle, available };
}
