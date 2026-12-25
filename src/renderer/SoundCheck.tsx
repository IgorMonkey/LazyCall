import { useEffect, useRef, useState } from "react";
import type { SourceRole } from "../shared";
import { useI18n } from "./i18n";
import { Button, IconButton } from "./ui";
import { checkSound, waiting, type Signal } from "./sound-check";

// A level indicator, not a waveform history. No sampling loop or simulated activity.
const strokes = [4, 8, 13, 9, 18, 12, 15, 8, 5];

export function Meter({ source, name, title, value, active }: { source: SourceRole; name: string; title: string; value: number; active: boolean }) {
  const level = active ? Math.sqrt(Math.min(1, Math.max(0, value))) : 0;
  return <div className="meter" data-source={source}>
    <span className="meter-label" title={title}>{name}</span>
    <span className="meter-bars" aria-hidden="true">
      {strokes.map((height, index) => {
        const distance = Math.abs(index - 4);
        const lit = level * 5 > distance;
        return <i key={index} className={lit ? "lit" : undefined}
          style={{ height: lit ? Math.round(4 + (height - 4) * level) : 3 }} />;
      })}
    </span>
  </div>;
}

const labels: Record<Signal, string> = {
  waiting: "Подключаем…", active: "Звук есть", silent: "Пока тихо", denied: "Нет доступа. Проверьте разрешения Windows.",
  missing: "Нет звуковой дорожки", busy: "Устройство занято или недоступно", ended: "Соединение прервано",
  muted: "Звук отключён", failed: "Не удалось подключиться", timeout: "Время подключения истекло"
};

export function SoundCheck({ micId, sourceId, disabled }: { micId: string; sourceId: string; disabled: boolean }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const stop = useRef<() => void>(undefined);
  const [values, setValues] = useState(waiting);
  const [seconds, setSeconds] = useState(0);
  const [tested, setTested] = useState(false);
  useEffect(() => () => stop.current?.(), []);
  function start() {
    stop.current?.();
    setValues(waiting()); setTested(true); setSeconds(10);
    stop.current = checkSound(micId, sourceId, (signals, remaining) => {
      setValues(signals); setSeconds(remaining);
    });
  }
  function finish() {
    stop.current?.();
    dialog.current?.close();
  }
  return <>
    <Button size="compact" variant="text" disabled={disabled} aria-haspopup="dialog" onClick={() => {
      setTested(false); setSeconds(0); setValues(waiting()); dialog.current?.showModal();
    }}>{t("Проверить звук")}</Button>
    <dialog ref={dialog} className="sound-dialog" aria-labelledby="sound-title"
      onCancel={finish} onClose={() => stop.current?.()}>
      <div className="settings-heading"><h2 id="sound-title">{t("Проверка звука")}</h2>
        <IconButton icon="close" aria-label={t("close")} onClick={finish} /></div>
      <div className="sound-body">
        <p>{t("Скажите пару слов и включите звук в приложении созвона. За 10 секунд проверим оба канала без сохранения записи и отправки данных.")}</p>
        <div className="sound-signals" role="status">
          {(["self", "remote"] as const).map(key => {
            const { signal, level } = values[key];
            const name = key === "self" ? t("Микрофон") : t("Системный звук");
            const label = !tested ? t("Не проверено") :
              signal === "denied" && key === "remote" ? t("Нет доступа к окну. Обновите список окон и проверьте разрешения.") :
              signal === "missing" && key === "self" ? t("Микрофон не найден") :
              signal === "silent" && !seconds ? t("Звук не обнаружен") : t(labels[signal]);
            return <div key={key}><Meter source={key} name={name} title={name} value={level} active={!!seconds} /><span>{label}</span></div>;
          })}
        </div>
        <p className="sound-hint">{t("Windows передаёт общий звук выхода по умолчанию. Проверьте выход приложения в микшере громкости. Выбор окна не ограничивает звук одним приложением.")}</p>
        <p className="sound-hint">{t("Для проверки запрашиваем доступ к выбранному окну. Видеодорожку сразу отключаем.")}</p>
      </div>
      <div className="settings-actions">
        {seconds > 0 ? <><span>{t("Осталось {seconds} с", { seconds })}</span><Button onClick={finish}>{t("Завершить проверку")}</Button></> :
          <><Button variant="quiet" onClick={finish}>{tested ? t("Готово") : t("cancel")}</Button>
            <Button variant="primary" onClick={start}>{tested ? t("Проверить ещё раз") : t("Начать проверку")}</Button></>}
      </div>
    </dialog>
  </>;
}
