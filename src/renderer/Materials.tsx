import { useRef, useState } from "react";
import type { FrameStatus, Project, ProjectContext, WindowSource } from "../shared";
import { Button, Checkbox, Disclosure, Field, Icon, IconButton, TextArea } from "./ui";
import { CLIP_SHORTCUT } from "../shared";
import { ProjectContext as ProjectContextPanel } from "./ProjectContext";
import { useI18n } from "./i18n";
import "./materials.css";

import type { useMeetingFrames } from "./useMeetingFrames";

export function Materials({ preparing, shots, api, trigger, onClosed, source, preview, frameTime, frameState, phase, epoch, project, onGoalSaved, onSnapshot, onChooseWindow }: {
  preparing: boolean;
  shots: ReturnType<typeof useMeetingFrames>;
  api?: boolean; trigger: React.Ref<HTMLButtonElement>; onClosed: (context: ProjectContext) => void;
  source?: WindowSource; preview: string; frameTime?: string; frameState?: FrameStatus | "saving" | "stale";
  phase: string; epoch: number; project: Project | null; onGoalSaved: (goal: string) => void; onSnapshot: () => void; onChooseWindow?: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [context, setContext] = useState<ProjectContext>({ goal: "", files: [] });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [contextBusy, setContextBusy] = useState(false);
  const [opened, setOpened] = useState(false);
  const request = useRef(0);
  const open = async () => {
    const id = ++request.current;
    if (!dialog.current?.open) dialog.current?.showModal();
    setLoading(true); setError(""); setOpened(false);
    try {
      const current = await window.callme.projectContext();
      if (request.current !== id) return;
      setContext(current); setDirty(false); setOpened(true);
    } catch { if (request.current === id) setError("Не удалось открыть материалы встречи."); }
    finally { if (request.current === id) setLoading(false); }
  };
  const saveGoal = async () => {
    if (!dirty) return true;
    setSaving(true); setError("");
    try {
      const saved = await window.callme.setGoal(context.goal);
      setContext(saved); onGoalSaved(saved.goal); setDirty(false);
      return true;
    }
    catch { setError("Не удалось сохранить цель встречи."); return false; }
    finally { setSaving(false); }
  };
  const close = async () => { if (await saveGoal()) dialog.current?.close(); };
  const chooseWindow = async () => {
    if (!await saveGoal()) return;
    dialog.current?.close();
    onChooseWindow?.();
  };
  const files = async (removeId?: string) => {
    if (!await saveGoal()) return;
    setSaving(true); setError("");
    try {
      setContext(removeId ? await window.callme.removeContextFile(removeId) : await window.callme.addContextFiles());
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const duringCall = phase === "live" || phase === "paused";
  const screen = (
    <section className="materials-screen" aria-label={t("Экран созвона")}>
      {source ? <Disclosure defaultOpen={duringCall} label={<><span>{t("Экран созвона")}</span><span className="materials-screen-summary screen-caption" title={source.name}>{source.name}</span></>}>
        {phase === "live" && (shots.buffering || !!shots.clipSeconds) ? <div className="preview">
          <video ref={shots.attachPreview} aria-label={t("Выбранное окно созвона")} muted autoPlay playsInline disablePictureInPicture />
        </div> : phase === "paused" ? <p className="materials-help">{t("Звук и кадры не поступают")}</p> :
          preview || source.thumbnail ? <div className="preview"><img src={preview || source.thumbnail} alt={t("Выбранное окно созвона")} /></div> : <p className="materials-help">{t("Кадр появится после начала встречи.")}</p>}
        {phase === "live" && shots.canClip && !shots.clipSeconds && <div className="screen-replay">
          <Checkbox checked={shots.buffering} onChange={shots.toggleReplay} disabled={shots.savingClip} aria-describedby="replay-help">
            {t("Хранить последние 10 секунд")}
          </Checkbox>
          <p id="replay-help" className="materials-help">{t("Только в памяти, без звука. Пауза очищает буфер и выключает его. Пока он включён, автоматические снимки и серия недоступны.")}</p>
        </div>}
        {shots.buffering ? <div className="snapshot-actions">
          <Button size="compact" icon="clip" disabled={!shots.replaySeconds} loading={shots.savingClip} onClick={shots.toggleClip}>
            {shots.replaySeconds === 1 ? t("Сохранить 1 с") : shots.replaySeconds ?
              t("Сохранить последние {seconds} с", { seconds: shots.replaySeconds }) : t("Заполняем буфер…")}
          </Button>
          {shots.frames.at(-1)?.clipMs && <span className="materials-help" role="status">{t("Клип сохранён на компьютере. Откройте его в ленте встречи.")}</span>}
        </div> : phase === "live" && (shots.clipSeconds || shots.savingClip) ? <div className="snapshot-actions">
          <Button size="compact" icon="stop" loading={shots.savingClip} onClick={shots.toggleClip}>
            {shots.savingClip ? t("Сохраняем клип…") : t("Стоп ({seconds} с)", { seconds: shots.clipSeconds })}
          </Button>
          <span role="status">{t("Без звука. Клип можно сохранить с задачей локально.")}</span>
        </div> : !api && phase === "live" && <>
          <p className="materials-help" role="status">{frameState === "limit" ? t("Сохранено 200 кадров. До конца встречи помощник работает без экрана.") :
            frameState === "off" ? t("Передача кадров выключена в настройках помощника.") :
            shots.remaining ? t("Серия сохраняется локально. Осталось секунд: {seconds}", { seconds: shots.remaining }) :
            shots.frames.at(-1)?.clipMs && frameState !== "saving" && frameState !== "skipped" ? t("Клип сохранён на компьютере. Откройте его в ленте встречи.") :
            frameState === "stale" ? t("Кадр устарел. Обновите его, чтобы показать окно помощнику.") :
            frameState === "saving" ? t("Сохраняем кадр…") :
            frameState === "skipped" ? t("Новый кадр не сохранён. Повторите через две секунды.") :
            frameTime ? t("Сохранён кадр {time}. Codex может получить его в течение 30 секунд.", { time: frameTime }) :
            shots.frames.at(-1)?.burst ? t("Кадры серии остаются на компьютере. Выберите их в ленте для задачи.") :
            t("Ожидаем первый кадр выбранного окна.")}</p>
        </>}
        {(shots.available || shots.canClip) && !shots.buffering && !shots.clipSeconds && !shots.savingClip && <div className="snapshot-actions">
          {shots.available && <>
            <Button size="compact" icon="screen" disabled={!!shots.remaining} loading={frameState === "saving"} onClick={onSnapshot}>{t("Кадр сейчас")}</Button>
            <Button size="compact" variant="quiet" icon={shots.remaining ? "stop" : "frames"} onClick={shots.toggle}>{shots.remaining ? t("Остановить серию") : t("Серия на 10 секунд")}</Button>
          </>}
          {shots.canClip && <Button size="compact" variant="quiet" icon="clip" onClick={shots.toggleClip}
            title={t("Записать до 10 секунд без звука. Клип останется на компьютере.")}>{t("Клип без звука")}</Button>}
        </div>}
        {shots.available && <p className="materials-help">{t("В серии сохраняется один кадр в секунду. Помощник автоматически их не получает.")}</p>}
        {shots.canClip && shots.shortcut !== undefined && <p className="materials-help">{t(!shots.shortcut ?
          "{key} недоступно. Используйте кнопку клипа." : shots.buffering ?
          "{key} сохраняет последние секунды." : "{key} включает и останавливает запись клипа.", { key: CLIP_SHORTCUT })}</p>}
        {shots.clipError && <p role="alert" className="materials-help">{t(shots.clipError)}</p>}
      </Disclosure> : <div className="materials-screen-empty">
        <div><h3>{t("Экран созвона")}</h3><p className="materials-help">{phase === "idle" ? t("Окно ещё не выбрано.") : t("Окно выбирается перед началом новой встречи.")}</p></div>
        {phase === "idle" && onChooseWindow && <Button size="compact" variant="secondary" icon="screen" disabled={loading || saving || contextBusy} onClick={() => void chooseWindow()}>{t("К выбору окна")}</Button>}
      </div>}
      {source && <p className="materials-help capture-scope">{t("Системный звук включает другие приложения на том же устройстве вывода.")}</p>}
    </section>
  );
  return <>
    {preparing ?
      <Button ref={trigger} className="materials-trigger" size="compact" variant="quiet" icon="folder" onClick={() => void open()} aria-haspopup="dialog">{t("Цель и материалы")}</Button> :
      <IconButton ref={trigger} className="materials-trigger" icon="folder" aria-label={t("Экран и файлы")} onClick={() => void open()} aria-haspopup="dialog" title={t("Цель встречи, выбранные файлы и экран")} />}
    <dialog ref={dialog} onClose={() => { request.current++; if (opened) onClosed(context); setOpened(false); setContextBusy(false); }} className="materials-dialog" aria-labelledby="materials-title" onCancel={event => { if (saving || contextBusy || dirty) { event.preventDefault(); if (!saving && !contextBusy) void close(); } }}>
      <div className="settings-heading">
        <h2 id="materials-title">{t("Материалы встречи")}</h2>
        <IconButton icon="close" disabled={saving || contextBusy} onClick={() => void close()} aria-label={t("Закрыть материалы")} />
      </div>
      <div className="materials-body" aria-busy={loading || saving || contextBusy}>
        {loading && <div role="status" className="materials-loading">{t("Загрузка…")}{duringCall && <span className="preview" aria-hidden="true" />}<span aria-hidden="true" /><span aria-hidden="true" /></div>}
        {opened && <>
        {duringCall && screen}
        <section className="meeting-context-fields">
          <Field id="meeting-goal" label={t("Цель встречи")}><TextArea id="meeting-goal" rows={2} maxLength={4000} value={context.goal} placeholder={t("Что нужно решить?")} disabled={loading || saving || contextBusy} onChange={event => { setContext({ ...context, goal: event.target.value }); setDirty(true); }} /></Field>
          <div className="materials-context-group">
            {api && <p className="materials-help">{t("API использует только текст встречи. Файлы и кадры останутся на компьютере.")}</p>}
            <ProjectContextPanel api={api} project={project} epoch={epoch} phase={phase} files={context.files} goal={context.goal} onBeforeChange={saveGoal} onContextChanged={setContext} onBusy={setContextBusy} />
            <div className="materials-documents">
              <div className="materials-section-heading"><h3>{t("Документы ({count})", { count: context.files.length })}</h3><Button size="compact" variant="quiet" icon="plus" title={t("Добавьте требования, описание сервиса или договорённости. Например: .md или .txt.")} disabled={loading || saving || contextBusy} onClick={() => void files()}>{t("Добавить документ")}</Button></div>
              {context.files.length > 0 && <ul className="context-files">{context.files.map(file => <li key={file.id}><Icon name="file" /><span title={file.relativePath || file.name}>{file.relativePath || file.name}<small>{file.bytes < 1024 ? file.bytes + t(" Б") : Math.ceil(file.bytes / 1024) + t(" КБ")}</small></span><IconButton icon="close" size="small" disabled={saving || contextBusy} aria-label={t("Убрать файл ") + file.name} onClick={() => void files(file.id)} /></li>)}</ul>}
              <p className="materials-help context-scope" title={project?.description}>{project ? t("Папка и документы останутся в проекте «{name}».", { name: project.name }) : t("Сохраняются для следующих встреч без проекта.")}</p>
            </div>
          </div>
        </section>
        {!duringCall && screen}
        </>}
        {error && !opened && <Button onClick={() => void open()}>{t("Загрузить снова")}</Button>}
        {error && <p className="settings-error" role="alert">{t(error)}</p>}
      </div>
      <div className="settings-actions"><Button variant="primary" loading={saving} disabled={loading || contextBusy} onClick={() => void close()}>{t("Готово")}</Button></div>
    </dialog>
  </>;
}
