import { useRef } from "react";
import { CLIP_SHORTCUT } from "../shared";
import { ActionMenu, type MenuAction } from "./ActionMenu";
import { useI18n } from "./i18n";
import { Button, IconButton } from "./ui";
import type { useMeetingFrames } from "./useMeetingFrames";
import "./live-capture.css";

export function LiveCapture({ shots, pauseChanging, saving, saved, onSnapshot }: {
  shots: ReturnType<typeof useMeetingFrames>; pauseChanging: boolean; saving: boolean; saved: boolean; onSnapshot: () => void;
}) {
  const { t } = useI18n();
  const primary = useRef<HTMLButtonElement>(null);
  const { remaining, clipSeconds, savingClip, replaySeconds, buffering, available, canClip } = shots;
  const active = remaining || clipSeconds;
  const screenshot = available && !active;
  const shortcut = shots.shortcut ? CLIP_SHORTCUT : undefined;
  const options: MenuAction[] = [];
  // The menu disappears while recording. Leave keyboard users on the stop action.
  const start = (run: () => void) => () => { primary.current?.focus(); run(); };
  if (screenshot && canClip) options.push({
    icon: "clip", label: t("Клип без звука"), description: t("Запись до 10 секунд на этом устройстве"),
    shortcut, run: start(shots.toggleClip)
  });
  if (screenshot) options.push({
    icon: "frames", label: t("Серия на 10 секунд"), description: t("Один снимок в секунду на этом устройстве"),
    run: start(shots.toggle)
  });
  if (canClip && !active && !savingClip && !buffering) options.push({
    icon: "clock", label: t("Хранить последние 10 секунд"),
    description: t("В памяти, без звука. Снимки отключатся. Пауза очистит буфер."), run: shots.toggleReplay
  });
  const clipHint = buffering ? t("Буфер включён. Сохраните клип, чтобы оставить последние секунды во встрече.") :
    t("Записать до 10 секунд без звука. Клип останется на компьютере.");
  const stop = remaining ? t("Остановить серию") : t("Остановить клип");
  return <>
    {(available || canClip) && <div className="live-capture" role="group" aria-label={t("Кадры и клипы")}>
      <Button ref={primary} variant="quiet" size="compact"
        className={screenshot ? "burst-action single-shot" : remaining ? "burst-action" : "burst-action clip-action"}
        disabled={pauseChanging || (screenshot && saving) || replaySeconds === 0} loading={savingClip}
        icon={active ? "stop" : screenshot ? saved ? "check" : "frames" : "clip"}
        aria-label={active ? stop : undefined} aria-pressed={active ? true : undefined}
        onClick={remaining ? shots.toggle : screenshot ? onSnapshot : shots.toggleClip}
        title={active ? stop : screenshot ? t("Сохранить один кадр на этом устройстве") : clipHint + (shortcut ? " (" + shortcut + ")" : "")}>
        {savingClip ? t("Сохраняем клип…") : active ? t("Стоп ({seconds} с)", { seconds: active }) :
          screenshot ? t("Снимок") : !buffering ? t("Клип") : replaySeconds === 1 ? t("Сохранить 1 с") :
            replaySeconds ? t("Сохранить последние {seconds} с", { seconds: replaySeconds }) : t("Заполняем буфер…")}
      </Button>
      {buffering && <IconButton size="small" icon="close" disabled={savingClip || pauseChanging}
        aria-label={t("Выключить буфер")} title={t("Выключить буфер")} onClick={shots.toggleReplay} />}
      {options.length > 0 && <ActionMenu icon="chevron" label={t("Кадры и клипы")} triggerClass="live-capture-trigger"
        disabled={pauseChanging} actions={options} />}
    </div>}
    {shots.clipLimit && <span title={t("Достигнут лимит клипов на встречу.")}>{t("Клипы: {count} из {count}", { count: shots.clips })}</span>}
  </>;
}
