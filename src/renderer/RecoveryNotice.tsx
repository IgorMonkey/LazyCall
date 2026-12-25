import { useEffect, useState } from "react";
import { useI18n } from "./i18n";
import { Button, IconButton } from "./ui";
import type { DesktopApi } from "../shared";

type Recovery = Awaited<ReturnType<DesktopApi["interruptedMeeting"]>>;

export function RecoveryNotice({ disabled, revision, onOpen }: {
  disabled: boolean; revision: number; onOpen: (id: string) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [record, setRecord] = useState<Recovery>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let active = true;
    if (hidden) return;
    setError(false);
    setRecord(null);
    void window.callme.interruptedMeeting?.().then(value => {
      if (active) setRecord(value);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [revision, retry, hidden]);
  if (hidden || (!record && !error)) return null;
  const act = async (id: string, open: boolean) => {
    setBusy(true);
    try {
      if (open) await onOpen(id);
      else await window.callme.dismissInterrupted(id);
      setHidden(true);
    } catch { setError(true); }
    finally { setBusy(false); }
  };
  const later = t("Напомнить при следующем запуске");
  return <section className="alert info recovery-notice" aria-label={t("Запись прервана")}>
    {error || !record ? <>
      <span role="alert">{t("Не удалось проверить прерванную запись. Повторите попытку или откройте историю встреч.")}</span>
      <Button size="compact" disabled={disabled || busy} onClick={() => setRetry(value => value + 1)}>{t("Повторить")}</Button>
    </> : <>
      <span role="status">{t("Запись от {date} прервалась. Можно открыть сохранённую часть.", {
        date: new Date(record.startedAt).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      })}</span>
      <Button size="compact" loading={busy} disabled={disabled || busy} onClick={() => void act(record.id, true)}>{t("Открыть запись")}</Button>
      <Button size="compact" variant="quiet" disabled={disabled || busy} onClick={() => void act(record.id, false)}>{t("Не напоминать")}</Button>
    </>}
    <IconButton icon="close" size="small" disabled={busy} aria-label={later} title={later} onClick={() => setHidden(true)} />
  </section>;
}
