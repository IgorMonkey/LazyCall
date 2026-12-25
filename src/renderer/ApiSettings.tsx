import { useEffect, useState } from "react";
import type { AppSettings } from "../shared";
import { useI18n } from "./i18n";
import { Button, Field, Input } from "./ui";

const errors = ["Проверьте базовый адрес API", "Проверьте ID модели API", "Проверьте ключ API",
  "Не удалось запустить модель. Верните встроенную модель или скачайте Base заново.",
  "Защищённое хранилище ключей API недоступно", "Дождитесь завершения текущего действия"];
export function settingsError(error: unknown) {
  return errors.find(message => error instanceof Error && error.message.endsWith(message))
    ?? "Не удалось сохранить настройки. Попробуйте ещё раз.";
}

type Profile = NonNullable<AppSettings["api"]>;
type Destination = Awaited<ReturnType<typeof window.callme.apiEndpoint>>;

export function ApiSettings({ profile, onChange, secret, setSecret, disabled }: {
  profile: Profile; onChange: (value: Profile) => void; secret: string; setSecret: (key: string) => void; disabled: boolean;
}) {
  const { t } = useI18n();
  const { endpoint, model } = profile;
  const [destination, setDestination] = useState<Destination>();
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    if (!endpoint.trim()) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void window.callme.apiEndpoint(endpoint).then(info => {
        if (active) setDestination(info);
      }, cause => { if (active) setError(settingsError(cause)); });
    }, 240);
    return () => { active = false; window.clearTimeout(timer); };
  }, [endpoint]);
  const remove = async () => {
    setRemoving(true); setError("");
    try {
      await window.callme.removeApiKey(endpoint);
      setSecret(""); setDestination(info => info && { ...info, configured: false });
    } catch (cause) { setError(settingsError(cause)); }
    finally { setRemoving(false); setConfirm(false); }
  };
  return <div className="settings-card api-settings">
    <Field id="api-base" label={t("Базовый адрес API")} layout="inline">
      <Input id="api-base" autoComplete="off" spellCheck={false} disabled={disabled || removing}
        placeholder="https://example.com/v1" value={endpoint} onChange={event => {
          setDestination(undefined); setConfirm(false); setSecret(""); setError("");
          onChange({ ...profile, endpoint: event.target.value });
        }} />
    </Field>
    {destination && <p className="settings-help" role="status">
      {t(destination.local ? "Этот компьютер" : "Внешний сервер")} — {destination.endpoint}/chat/completions
    </p>}
    <Field id="api-model" label={t("ID модели")} layout="inline">
      <Input id="api-model" autoComplete="off" spellCheck={false} disabled={disabled || removing} value={model}
        onChange={event => onChange({ ...profile, model: event.target.value })} />
    </Field>
    <Field id="api-key" label={t("Ключ API")} layout="inline">
      <Input id="api-key" type="password" autoComplete="new-password" value={secret} disabled={disabled || removing || !destination}
        placeholder={destination?.configured ? t("Ключ сохранён") : destination?.local ? t("Для локального сервера необязательно") : ""}
        onChange={event => setSecret(event.target.value)} />
    </Field>
    {destination?.configured && <div>
      {confirm && <p className="settings-help">{t("Удаление ключа применится сразу.")}</p>}
      <Button type="button" size="compact" variant="text" disabled={disabled || removing} onClick={() => setConfirm(!confirm)}>{t(confirm ? "cancel" : "Удалить ключ")}</Button>
      {confirm && <Button type="button" size="compact" loading={removing} disabled={disabled} onClick={() => void remove()}>{t("Удалить сейчас")}</Button>}
    </div>}
    {error && <p className="settings-error" role="alert">{t(error)}</p>}
    <p className="settings-help">{t("Только по запросу отправляются вопрос и фрагменты текущей расшифровки. Без заметок, файлов, снимков экрана и веб-поиска.")}</p>
    <p className="settings-help">{t("Сервис может взимать отдельную плату. Сохранение не отправляет запрос.")}</p>
  </div>;
}
