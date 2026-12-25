import { useEffect, useState } from "react";
import type { AppSettings, SpeechModelStatus } from "../shared";
import { useI18n } from "./i18n";
import { Button, Field, Progress, Select } from "./ui";
import "./speech-models.css";

type Model = NonNullable<AppSettings["speechModel"]>;
type Operation = "download" | "remove";

// Keep transfer state above the tab panel. A tab change must not unlock Save
// or start another transfer, and reopening Settings reads the current state.
export function useSpeechModels(open: boolean) {
  const [status, setStatus] = useState<SpeechModelStatus>();
  const [operation, setOperation] = useState<Operation>();
  const [cancelling, setCancelling] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!open) { setStatus(undefined); setFailed(false); return; }
    let active = true;
    let timer: number | undefined;
    const read = async () => {
      try {
        const next = await window.callme.speechModelStatus();
        if (!active) return;
        setStatus(next);
        if (next.state === "downloading" || operation === "download") timer = window.setTimeout(read, 500);
      } catch {
        if (active) setFailed(true);
      }
    };
    void read();
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, operation, revision]);

  const run = async (action: Operation) => {
    setOperation(action); setFailed(false);
    try {
      if (action === "download") await window.callme.downloadSpeechModel();
      else await window.callme.removeSpeechModel();
    } catch { setFailed(true); }
    finally { setOperation(undefined); refresh(old => old + 1); }
  };
  const cancel = async () => {
    setCancelling(true);
    try { await window.callme.cancelSpeechModel(); }
    catch { setFailed(true); }
    finally { setCancelling(false); refresh(old => old + 1); }
  };
  const downloading = operation === "download" || status?.state === "downloading";
  return {
    status, downloading, cancelling, failed, removing: operation === "remove",
    pending: downloading || !!operation || cancelling || (open && !status && !failed), run, cancel,
    retry: () => { setFailed(false); refresh(old => old + 1); }
  };
}

export function SpeechModels({ manager, selected, active, onSelect, disabled }: {
  manager: ReturnType<typeof useSpeechModels>; selected: Model; active: Model;
  onSelect: (model: Model) => void; disabled: boolean;
}) {
  const { t } = useI18n();
  const { status, downloading, pending, removing, cancelling, failed } = manager;
  const installed = status?.state === "installed";
  const error = status?.error ?? (status?.state === "invalid" ? "integrity" : undefined);
  const percent = status?.state === "downloading" && status.size > 0 ? Math.floor(100 * status.received / status.size) : 0;
  const canRemove = installed && selected !== "base" && active !== "base";
  const problem = error === "space" ? t("Освободите 60 МБ на диске и повторите загрузку.")
    : error === "network" ? t("Проверьте подключение к интернету и повторите загрузку.")
    : error === "integrity" ? t("Файл Base не прошёл проверку. Скачайте его заново.")
    : t("Проверьте доступ к папке данных LazyCall и повторите попытку.");

  return <div className="settings-card speech-models">
    <Field layout="inline" id="speech-model" label={t("Модель речи")}>
      <Select id="speech-model" disabled={disabled || pending || (!installed && selected !== "base")}
        value={selected} onChange={event => onSelect(event.target.value as Model)}>
        <option value="bundled">{t("Large v3 Turbo Q5_0 (встроена)")}</option>
        <option value="base" disabled={!installed}>Base Q5_1</option>
      </Select>
    </Field>
    <p className="settings-help">{t("Обе модели Whisper распознают русскую и английскую речь офлайн. Модель помощника не изменится. Встроенная занимает 574 МБ.")}</p>
    <div className="speech-model-option">
      <div>
        <strong>Base Q5_1</strong>
        <span className="settings-help">{downloading
          ? percent === 100 ? t("Проверяем файл…") : t("Загрузка {percent}%", { percent })
          : installed ? t("Установлена, 60 МБ") : t("60 МБ с Hugging Face")}</span>
      </div>
      {downloading ? <Button size="compact" loading={cancelling} onClick={manager.cancel}>{t("Отменить загрузку")}</Button>
        : failed ? <Button size="compact" disabled={pending} onClick={manager.retry}>{t("Проверить снова")}</Button>
        : !status ? <span className="settings-help" role="status">{t("Проверяем файл…")}</span>
        : canRemove ? <Button size="compact" variant="text" loading={removing} disabled={disabled} onClick={() => manager.run("remove")}>{t("Удалить Base")}</Button>
        : !installed && active !== "base" && <Button size="compact" disabled={disabled || pending || selected === "base"} onClick={() => manager.run("download")}>{error ? t("Скачать заново") : t("Скачать Base")}</Button>}
    </div>
    {downloading && <Progress label={t("Загрузка Base")} percent={percent} />}
    {failed ? <p className="settings-error" role="alert">{t("Не удалось обновить состояние Base. Проверьте его снова.")}</p>
      : !installed && !pending && (active === "base" || selected === "base") ? <p className="settings-error" role="alert">{t("Файл Base недоступен. Выберите встроенную модель и сохраните настройки.")}</p>
      : error && !pending ? <p className="settings-error" role="alert">{problem}</p>
      : installed && !pending && <p className="settings-help" role="status">{selected !== active
        ? t("Сохраните настройки, чтобы сменить модель речи.")
        : active === "base" ? t("Для удаления Base выберите встроенную модель и сохраните настройки.")
        : t("Чтобы использовать Base, выберите её выше и сохраните настройки.")}</p>}
    <p className="settings-help">{t("В тесте на Ryzen 7 7800X3D Base быстрее выдала первый текст, но исказила срок и термин API в русской речи.")}</p>
  </div>;
}
