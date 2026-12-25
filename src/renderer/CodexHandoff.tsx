import { useEffect, useRef, useState } from "react";
import type { CodexIntegration } from "../shared";
import { Button, IconButton } from "./ui";
import "./codex-handoff.css";
import { useI18n } from "./i18n";

export function CodexConnection() {
  const { t } = useI18n();
  const [status, setStatus] = useState<CodexIntegration | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => window.callme.codexIntegration()).then(value => { if (mounted) setStatus(value); }).catch(() => { if (mounted) setMessage("Не удалось проверить подключение."); });
    return () => { mounted = false; };
  }, []);
  const change = async (connect: boolean) => {
    setBusy(true); setMessage("");
    try {
      setStatus(await (connect ? window.callme.connectCodexIntegration() : window.callme.disconnectCodexIntegration()));
      setMessage(connect ? "В Codex открыта страница LazyCall. Завершите установку или обновление там, затем выберите LazyCall в нужном чате." : "Доступ к встречам отключён.");
    } catch { setMessage(connect ? "Не удалось подключить LazyCall." : "Не удалось отключить доступ."); }
    finally { setBusy(false); }
  };
  return <section className="codex-connection">
    <h3>LazyCall {t("in Codex")}</h3>
    <p className="settings-help">{t("Подключение даёт Codex доступ на чтение сохранённых встреч и материалов проектов. В любом локальном чате можно попросить найти встречу и разобрать итоги.")}</p>
    <div className="codex-connection-actions"><Button size="compact" loading={busy} onClick={() => void change(true)}>{status?.enabled ? t("Открыть подключение") : t("Подключить LazyCall")}</Button>{status?.enabled && <Button size="compact" variant="quiet" disabled={busy} onClick={() => void change(false)}>{t("Отключить доступ")}</Button>}</div>
    {message && <p className="settings-help" role="status">{t(message)}</p>}
  </section>;
}

export function CodexHandoff({ disabled, beforeTransfer, onNotice, onReview }: { onReview: () => void; disabled: boolean; beforeTransfer: () => Promise<void>; onNotice: (message: string) => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openCount, setOpenCount] = useState(0);
  const openChat = async () => {
    setBusy(true); setError("");
    try {
      try { await beforeTransfer(); }
      catch { setError("Не удалось сохранить заметки. Повторите попытку."); return; }
      await window.callme.continueInCodex();
      dialog.current?.close();
      onNotice(t("В Codex подготовлен черновик с материалами записи. Отправьте его, чтобы продолжить."));
    } catch { setError("Не удалось открыть новый чат Codex. Проверьте установку и повторите попытку."); }
    finally { setBusy(false); }
  };
  return <>
    <Button variant="secondary" disabled={disabled} onClick={() => { setError(""); setOpenCount(old => old + 1); dialog.current?.showModal(); }} title={disabled ? t("Дождитесь ответа или остановите его") : t("Продолжить работу с записью")}>{t("Продолжить в Codex")}</Button>
    <dialog ref={dialog} className="codex-handoff-dialog" aria-labelledby="codex-handoff-title" onCancel={event => { if (busy) event.preventDefault(); }}>
      <div className="settings-heading"><h2 id="codex-handoff-title">{t("Продолжить в Codex")}</h2><IconButton icon="close" disabled={busy} aria-label={t("Закрыть передачу в Codex")} onClick={() => dialog.current?.close()} /></div>
      <div className="codex-handoff-body">
        <section>
          <h3>{t("Новый чат")}</h3>
          <p>{t("Откроется черновик с расшифровкой, заметками, итогами и выбранными материалами проекта.")}</p>
          <Button variant="primary" disabled={busy} loading={busy} onClick={() => void openChat()}>{t("Открыть новый чат")}</Button>
          {error && <p className="settings-error" role="alert">{t(error)}</p>}
        </section>
        <section>
          <h3>{t("Существующий чат")}</h3>
          <p>{t("Проверьте черновик задачи и скопируйте только нужный текст. Затем вставьте его в свой чат.")}</p>
          <Button disabled={busy} onClick={() => { dialog.current?.close(); onReview(); }}>{t("Перейти к задаче")}</Button>
        </section>
        <CodexConnection key={openCount} />
      </div>
    </dialog>
  </>;
}
