import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type RefObject, type SetStateAction } from "react";
import { MAX_MEETING_FRAMES, MAX_MEETING_CLIPS, MAX_CLIP_MS, type DraftAttachment, type FrameCrop, type MeetingFrame } from "../shared";
import type { Capture } from "./capture";

export function useMeetingFrames(session: RefObject<string>, capture: RefObject<Capture | null>, epoch: number,
  phase: string, enabled: boolean) {
  const [frames, setFrames] = useState<MeetingFrame[]>([]);
  // An in-flight save can exhaust the native quota before the list refreshes.
  // Pausing clears transient capture status, but never frees a stored JPEG.
  const [quotaReached, setQuotaReached] = useState(false);
  const markStillLimit = useCallback(() => setQuotaReached(true), []);
  const [selected, replaceSelection] = useState<string[]>([]);
  const selectionEdited = useRef(false);
  const setSelected = useCallback((value: SetStateAction<string[]>) => {
    selectionEdited.current = true;
    replaceSelection(value);
  }, []);
  const [viewer, setViewer] = useState<{ id: string; quickMarkup: boolean }>();
  const open = useCallback((id?: string, quickMarkup = false) => {
    setViewer(id ? { id, quickMarkup } : undefined);
  }, []);
  const [loadError, setLoadError] = useState(false);
  const [attempt, retry] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [crops, setCrops] = useState<Record<string, FrameCrop>>({});
  const attachments = useMemo(() => selected.map(id => crops[id] ? { id, crop: crops[id] } : { id }), [selected, crops]);
  const restoreAttachments = useCallback((items: DraftAttachment[]) => {
    // A user can already be in the frame viewer while the draft is loading.
    if (selectionEdited.current) return false;
    replaceSelection(items.map(item => item.id));
    setCrops(Object.fromEntries(items.flatMap(({ id, crop }) => crop ? [[id, crop]] : [])));
    return true;
  }, []);
  const [clipSeconds, setClipSeconds] = useState(0);
  const [savingClip, setSavingClip] = useState(false);
  const [clipError, setClipError] = useState("");
  const [shortcut, setShortcut] = useState<boolean>();
  const [replaySeconds, setReplaySeconds] = useState<number>();
  const buffering = replaySeconds !== undefined;
  const clipJob = useRef<Promise<void> | null>(null);
  const active = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = useCallback(() => {
    clearInterval(timer.current);
    active.current = null;
    setRemaining(0);
  }, []);
  const clips = frames.filter(frame => frame.clipMs).length;
  const stillLimit = quotaReached || frames.length - clips >= MAX_MEETING_FRAMES;
  const available = phase === "live" && enabled && !buffering && !clipSeconds && !savingClip && !stillLimit;
  const clipLimit = clips >= MAX_MEETING_CLIPS;
  const canClip = phase === "live" && !remaining && !clipLimit;
  const replayFailed = () => {
    setReplaySeconds(undefined);
    setClipError("Не удалось включить буфер. Можно записать клип вручную.");
  };
  const toggleReplay = () => {
    if (!canClip || !capture.current || clipJob.current) return;
    setClipError("");
    if (buffering) {
      capture.current.clearReplay();
      setReplaySeconds(undefined);
      return;
    }
    try {
      capture.current.enableReplay(setReplaySeconds, replayFailed);
      setReplaySeconds(0);
    } catch { replayFailed(); }
  };
  const attachPreview = useCallback((node: HTMLVideoElement | null) => {
    const track = capture.current?.previewTrack;
    if (!node || !track) return;
    node.srcObject = new MediaStream([track]);
    return () => { node.srcObject = null; };
  }, [capture]);
  useLayoutEffect(() => {
    if (phase !== "live" || clipLimit) {
      capture.current?.clearReplay();
      setReplaySeconds(undefined);
    }
  }, [capture, phase, clipLimit, epoch]);
  const finishClip = useCallback(() => {
    capture.current?.stopClip();
    return clipJob.current;
  }, [capture]);
  const toggleClip = () => {
    if (clipJob.current) return void finishClip();
    if (!canClip || !capture.current || active.current) return;
    const current = capture.current;
    const id = session.current;
    setClipError("");
    let clock: ReturnType<typeof setInterval> | undefined;
    const record = () => {
      if (buffering) {
        setSavingClip(true);
        return current.saveReplay();
      }
      const start = performance.now();
      setClipSeconds(MAX_CLIP_MS / 1000);
      clock = setInterval(() => {
        setClipSeconds(Math.max(1, Math.ceil((MAX_CLIP_MS - performance.now() + start) / 1000)));
      }, 250);
      return current.recordClip(() => {
        clearInterval(clock);
        setClipSeconds(0);
        setSavingClip(true);
      });
    };
    clipJob.current = record().then(frame => {
      if (session.current === id) saved(frame);
    }).catch(() => {
      if (session.current === id) setClipError("Не удалось сохранить клип. Остальные материалы встречи доступны.");
    }).finally(() => {
      clearInterval(clock);
      setSavingClip(false);
      setClipSeconds(0);
      clipJob.current = null;
    });
  };
  const triggerShortcut = useEffectEvent((id: string) => {
    if (phase !== "live" || session.current !== id || !capture.current || capture.current.isPaused()) return;
    if (remaining) setClipError("Сначала остановите серию кадров.");
    else if (clipLimit) setClipError("Достигнут лимит клипов на встречу.");
    else if (replaySeconds !== 0 && !savingClip) toggleClip();
  });
  useEffect(() => {
    setShortcut(undefined);
    if (phase !== "live" || !window.callme.onClipShortcut) return;
    let active = true;
    const unsubscribe = window.callme.onClipShortcut(id => triggerShortcut(id));
    void window.callme.registerClipShortcut(session.current).catch(() => false).then(ok => { if (active) setShortcut(ok); });
    return () => { active = false; unsubscribe(); };
  }, [phase, session, epoch]);
  useLayoutEffect(() => {
    if (!available) stop();
    return stop;
  }, [epoch, available, stop]);

  const toggle = () => {
    if (active.current) return stop();
    if (!available || clipJob.current) return;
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
    setQuotaReached(false);
    selectionEdited.current = false;
    replaceSelection([]);
    setCrops({});
    setClipError("");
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
  const saved = useCallback((frame: MeetingFrame) => setFrames(previous => [...previous, frame].sort((a, b) => a.atMs - b.atMs)), []);
  const crop = (id: string, area?: FrameCrop) => setCrops(previous => {
    const next = { ...previous };
    if (area) next[id] = area;
    else delete next[id];
    return next;
  });
  return { frames, selected, setSelected, attachments, restoreAttachments, viewing: viewer?.id, quickMarkup: viewer?.quickMarkup, open, saved, loadError, reload: () => retry(n => n + 1),
    active, remaining, toggle, available, crops, crop, stillLimit, markStillLimit, clips, canClip, clipLimit, clipSeconds, savingClip, toggleClip, finishClip,
    buffering, replaySeconds, toggleReplay, attachPreview, shortcut, clipError, dismissClipError: () => setClipError("") };
}
