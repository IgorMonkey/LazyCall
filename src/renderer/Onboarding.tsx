import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";
import { useI18n } from "./i18n";
import "./onboarding.css";

export const ONBOARDING_DISMISSED_KEY = "callme.onboarding.dismissed.v1";

type StepCopy = { eyebrow: string; title: string; body: string; aside?: string; action?: string };
type Copy = { trigger: string; skip: string; back: string; next: string; done: string; progress: (step: number) => string; steps: StepCopy[] };

const content: Record<"ru" | "en", Copy> = {
  ru: {
    trigger: "Как пользоваться", skip: "Пропустить", back: "Назад", next: "Дальше", done: "Готово",
    progress: step => `Шаг ${step} из 3`,
    steps: [
      { eyebrow: "До встречи", title: "Выберите микрофон и окно созвона", body: "Проверьте звук и нажмите «Начать встречу». LazyCall расшифрует речь с микрофона и системный звук на этом компьютере.", aside: "Для расшифровки и заметок не нужны аккаунт и папка проекта." },
      { eyebrow: "Во время встречи", title: "Получите подсказку по реплике", body: "Нажмите «Подсказать ответ» или задайте свой вопрос. Codex может читать подключённые материалы. Совместимый API получает только вопрос и фрагменты расшифровки.", action: "Настроить помощника" },
      { eyebrow: "После встречи", title: "Соберите задачу из договорённостей", body: "Нажмите на время, чтобы сверить решение с репликой. Отметьте нужные пункты и нажмите «Подготовить задачу».", aside: "К черновику можно вернуться через историю встреч." }
    ]
  },
  en: {
    trigger: "How it works", skip: "Skip", back: "Back", next: "Next", done: "Done",
    progress: step => `Step ${step} of 3`,
    steps: [
      { eyebrow: "Before the meeting", title: "Choose a microphone and meeting window", body: "Check your audio and click Start meeting. LazyCall transcribes microphone and system audio on this computer.", aside: "Transcription and notes work without an account or project folder." },
      { eyebrow: "During the meeting", title: "Get a reply to the latest question", body: "Click Suggest an answer or ask your own question. Codex can read connected materials. A compatible API only receives the question and transcript excerpts.", action: "Set up the assistant" },
      { eyebrow: "After the meeting", title: "Turn decisions into a task", body: "Click a timestamp to check a decision against the transcript. Select the items you need and click Prepare task.", aside: "You can return to the draft from your meeting history." }
    ]
  }
};

function isDismissed() {
  try { return Boolean(window.localStorage.getItem(ONBOARDING_DISMISSED_KEY)); }
  catch { return false; }
}

export function Onboarding({ requestOpen = 0, showTrigger = true }: { requestOpen?: number; showTrigger?: boolean }) {
  const { locale } = useI18n();
  const copy = content[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [leavingStep, setLeavingStep] = useState<number | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);

  useEffect(() => {
    if (!isDismissed()) setVisible(true);
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (visible && !element.open) element.showModal();
    if (!visible && element.open) element.close();
  }, [visible]);

  useEffect(() => {
    if (leavingStep === null) return;
    const timer = window.setTimeout(() => setLeavingStep(null), 200);
    return () => window.clearTimeout(timer);
  }, [leavingStep]);

  const dismiss = () => {
    try { window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, "true"); } catch { /* The tutorial remains optional when storage is unavailable. */ }
    setVisible(false);
    window.setTimeout(() => (restoreFocus.current?.isConnected ? restoreFocus.current : trigger.current)?.focus(), 0);
  };
  const show = () => {
    restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setStep(0); setLeavingStep(null); setVisible(true);
  };
  useEffect(() => { if (requestOpen > 0) show(); }, [requestOpen]);
  const move = (next: number) => {
    if (next < 0 || next >= copy.steps.length) return;
    setDirection(next > step ? 1 : -1);
    setLeavingStep(step);
    setStep(next);
  };
  const openAssistantSettings = () => {
    dismiss();
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("callme:open-settings", { detail: { tab: "assistant" } })), 0);
  };
  const current = copy.steps[step];
  const last = step === copy.steps.length - 1;

  return <>
    {showTrigger && <Button ref={trigger} variant="quiet" size="compact" className="onboarding-trigger" onClick={show}>{copy.trigger}</Button>}
    <dialog ref={dialog} className="onboarding-dialog" aria-labelledby="onboarding-title" aria-describedby="onboarding-description" data-testid="onboarding-dialog" onCancel={event => { event.preventDefault(); dismiss(); }}>
      <div className="onboarding-shell">
        <div className="onboarding-topline">
          <strong>{current.eyebrow}</strong><span>{copy.progress(step + 1)}</span>
          {!last && <Button variant="quiet" size="compact" data-testid="onboarding-skip" onClick={dismiss}>{copy.skip}</Button>}
        </div>
        <div className="onboarding-stage" aria-live="polite">
          {leavingStep !== null && <Slide key={`leaving-${leavingStep}`} copy={copy.steps[leavingStep]} step={leavingStep} direction={direction} leaving />}
          <Slide key={`current-${step}`} copy={current} step={step} direction={direction} />
        </div>
        <div className="onboarding-actions">
          {step > 0 && <Button variant="quiet" data-testid="onboarding-back" onClick={() => move(step - 1)}>{copy.back}</Button>}
          <div className="onboarding-actions-main">
            {current.action && <Button variant="secondary" data-testid="onboarding-open-assistant" onClick={openAssistantSettings}>{current.action}</Button>}
            <Button variant="primary" data-testid={last ? "onboarding-done" : "onboarding-next"} onClick={() => last ? dismiss() : move(step + 1)}>{last ? copy.done : copy.next}</Button>
          </div>
        </div>
      </div>
    </dialog>
  </>;
}

function Slide({ copy, step, direction, leaving = false }: { copy: StepCopy; step: number; direction: 1 | -1; leaving?: boolean }) {
  return <section className={`onboarding-slide ${leaving ? "is-leaving" : "is-entering"} ${direction > 0 ? "is-forward" : "is-backward"}`} aria-hidden={leaving || undefined} data-testid={`onboarding-step-${step + 1}`}>
    <div className="onboarding-copy"><h2 id={leaving ? undefined : "onboarding-title"}>{copy.title}</h2><p id={leaving ? undefined : "onboarding-description"}>{copy.body}</p>{copy.aside && <p className="onboarding-aside">{copy.aside}</p>}</div>
  </section>;
}
