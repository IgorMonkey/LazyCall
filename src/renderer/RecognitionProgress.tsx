import { useEffect, useState } from "react";
import { useI18n } from "./i18n";
import type { WhisperStatus } from "../shared";

// This clock measures the oldest unprocessed chunk, including active inference.
// It does not estimate when the next words will appear.
export function RecognitionProgress({ pending, oldestQueuedAt }: WhisperStatus) {
  const { t } = useI18n();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!oldestQueuedAt) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = Date.now();
      const remaining = oldestQueuedAt + 12000 - current;
      setNow(current);
      timer = setTimeout(tick, remaining > 0 ? remaining : 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [oldestQueuedAt]);
  const seconds = oldestQueuedAt ? Math.floor((now - oldestQueuedAt) / 1000) : 0;
  const delayed = seconds >= 12;
  return <span className={"capture-progress" + (delayed ? " is-delayed" : "")}>
    <span role="status">{delayed ? t("Фраза в очереди") : t("Распознаём речь")}</span>
    {delayed ? <span className="queue-age" title={t("Время ожидания самой старой фразы")}> {t("{seconds} с", { seconds })}</span>
      : pending && pending > 1 ? ` (${pending})` : null}
  </span>;
}
