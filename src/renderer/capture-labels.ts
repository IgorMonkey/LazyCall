import type { CaptureInterruption } from "../shared";

export const interruptionLabel: Record<CaptureInterruption, string> = {
  microphone: "Микрофон недоступен",
  audio: "Пропал системный звук",
  window: "Окно созвона недоступно",
  output: "Изменился аудиовыход Windows",
  sleep: "Компьютер перешёл в спящий режим"
};
export const captureEnglish = {
  "Микрофон временно отключён.": "Microphone temporarily unavailable.",
  "Микрофон снова передаёт звук.": "Microphone is available again.",
  "Микрофон недоступен": "Microphone unavailable",
  "Пропал системный звук": "System audio unavailable",
  "Окно созвона недоступно": "Meeting window unavailable",
  "Изменился аудиовыход Windows": "Windows audio output changed",
  "Компьютер перешёл в спящий режим": "Computer went to sleep",
  "Проверьте источники и продолжите эту встречу.": "Check your sources and resume this meeting.",
  "Откройте LazyCall, чтобы продолжить запись.": "Open LazyCall to resume recording.",
  "Пропуск в записи": "Recording gap",
  "Проверьте источники записи.": "Check your recording sources.",
  "Выбранный микрофон больше недоступен. Обновите список устройств и выберите микрофон снова.": "The selected microphone is unavailable. Refresh the list and choose a microphone.",
  "Разрешите захват окна или экрана и повторите попытку.": "Allow window or screen capture and try again.",
  "Не удалось найти источник созвона. Обновите список окон и выберите его снова.": "Meeting window not found. Refresh the list and choose a window.",
  "Выбранный источник созвона больше недоступен. Обновите список окон и выберите его снова.": "Meeting window unavailable. Refresh the list and choose a window.",
  "Источник созвона занят другим приложением. Закройте захват в другом приложении и повторите попытку.": "Another app is capturing the window. Stop the other capture and try again.",
  "Разрешите доступ к микрофону и повторите попытку.": "Allow microphone access and try again.",
  "Не найден микрофон. Обновите список устройств и выберите микрофон снова.": "Microphone not found. Refresh the list and choose a microphone.",
  "Микрофон занят другим приложением. Закройте его в другом приложении и повторите попытку.": "Another app is using the microphone. Release it and try again."
};
