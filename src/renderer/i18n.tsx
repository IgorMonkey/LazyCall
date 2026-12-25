import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppSettings } from "../shared";
import { semanticCatalog } from "./i18n-catalog";

export type ResolvedLocale = "ru" | "en";
export type LocalePreference = AppSettings["locale"];

export function resolveLocale(value: LocalePreference = "system"): ResolvedLocale {
  if (value === "ru" || value === "en") return value;
  return /^ru(?:-|$)/i.test(navigator.language || "") ? "ru" : "en";
}

export const translationCatalog: Record<ResolvedLocale, Record<string, string>> = {
  ru: {
    ...semanticCatalog.ru,
    "Start recording in the main window — suggestions will appear here.": "Начните запись в основном окне — здесь появятся подсказки.",
    "Recording is paused. Resume it to request a suggestion.": "Запись на паузе. Продолжите её, чтобы запросить подсказку.",
    "Recording is finished. Open LazyCall to view results and continue.": "Запись завершена. Откройте LazyCall, чтобы посмотреть итоги и продолжить работу.",
    "A suggestion will be available after the assistant connects.": "Подсказка будет доступна после подключения помощника.",
    "Waiting for a participant message to suggest an answer.": "Ждём реплику собеседника, чтобы подсказать ответ.",
    "LazyCall suggestions": "Подсказки LazyCall", "Connecting meeting state…": "Подключаем состояние встречи…", "Answer at {time}": "Ответ на {time}",
    "Could not copy the answer.": "Не удалось скопировать ответ.", "Assistant is busy": "Помощник занят", "{key} — show or hide": "{key} — показать или скрыть",
    "{key} — unavailable or occupied": "{key} — недоступно или занято", "{key} — suggest answer": "{key} — подсказать ответ", "Escape — hide window.": "Escape — скрыть окно."
  },
  en: {
    "Показать весь ответ": "Show full answer", "Ответ готов": "Answer ready",
    "Перейти к вводу": "Skip to composer", "Лента встречи": "Meeting timeline", "Лента": "Timeline", "Две панели": "Split view",
    "С прошлых встреч": "From previous meetings",
    "Загружаем итоги прошлых встреч…": "Loading past meeting results…",
    "Не удалось загрузить прошлые итоги. Можно начать встречу без них.": "Could not load previous results. You can still start a meeting.",
    "Не удалось прочитать историю проекта. Помощник ответит без прошлых итогов.": "Could not read project history. The assistant will reply without past results.",
    "Загрузить снова": "Try again",
    "Здесь появятся подтверждённые итоги встреч проекта.": "Confirmed results from this project will appear here.",
    "Показать все пункты ({count})": "Show all items ({count})",
    "Скрыть остальные": "Show fewer",
    "Дата неизвестна": "Unknown date",
    "Заметка": "Note", "Свернуть": "Collapse", "Развернуть": "Expand",
    "К концу ленты": "Jump to latest", "Ответ на исходную реплику": "Reply to the original transcript",
    "В итоги": "Add to results", "Добавить реплику в итоги": "Add this line to meeting results",
    "Не удалось добавить пункт. Повторите попытку.": "Could not add this item. Try again.",
    "Черновик решения": "Decision draft", "Черновик вопроса": "Question draft",
    "Не удалось сохранить заметки. Повторите попытку.": "Could not save your notes. Try again.",
    "Закрыть проекты": "Close projects",
    "Не удалось проверить подключение.": "Could not check the connection.",
    "В Codex открыта страница LazyCall. Завершите установку или обновление там, затем выберите LazyCall в нужном чате.": "The LazyCall page is open in Codex. Finish installing or updating it there, then select LazyCall in your chat.",
    "Доступ к встречам отключён.": "Meeting access is off.",
    "Не удалось подключить LazyCall.": "Could not connect LazyCall.",
    "Не удалось отключить доступ.": "Could not turn off access.",
    "Не удалось открыть новый чат Codex. Проверьте установку и повторите попытку.": "Could not open a new Codex chat. Check that Codex is installed and try again.",
    "Обновить список окон и устройств": "Refresh the list of windows and devices",
    "Обновить окна и устройства": "Refresh windows and devices",
    "Включить микрофон, системный звук и захват выбранного окна": "Capture your microphone, system audio and the selected window",
    "Длительность {time}": "Duration {time}",
    "Длительность встречи: {time}": "Meeting duration: {time}",
    "Скрыть уведомление": "Dismiss notification",
    "Системный звук всех приложений на выбранном выходе": "System audio from all apps using the selected output",
    "Звук вашего микрофона": "Audio from your microphone",
    "Не удалось прочитать настройки.": "Could not load settings.",
    "Расшифровка и заметки сохранены в файл.": "Transcript and notes saved to a file.",
    "В заметках недостаточно места для этого ответа.": "Not enough space in notes for this answer.",
    "Добавлено в заметки.": "Added to notes.",
    "Создать из заметок": "Create from notes",
    "Разобрать": "Review",
    "К записи": "View recording",
    "Разобрать встречу": "Review meeting",
    "Запись прервана": "Recording interrupted",
    "Реплика недоступна": "Source unavailable",
    "Задача": "Task",
    "Открытый вопрос": "Open question",
    "Черновик задачи": "Task draft",
    "Что берём в работу?": "What should go into the task?",
    "Проверьте текст перед копированием. Черновик доступен, пока открыта встреча.": "Review before copying. The draft is available while this meeting is open.",
    "Название задачи": "Task title",
    "Описание задачи": "Task description",
    "Итоги изменились. Проверьте выбор и соберите черновик заново.": "The results changed. Check your selection and rebuild the draft.",
    "Задача скопирована": "Task copied",
    "Не удалось скопировать. Попробуйте ещё раз.": "Could not copy. Try again.",
    "К выбору пунктов": "Back to selection",
    "Скопировать задачу": "Copy task",
    "Не удалось составить итоги.": "Could not generate results.",
    "Повторить запрос": "Retry request",
    "Выберите подтверждённые пункты. Нажмите на время, чтобы проверить реплику.": "Select confirmed items. Click a timestamp to check the source.",
    "Речь не распознана. Можно добавить пункты вручную.": "No speech was transcribed. You can add items manually.",
    "Помощник не подключён. Можно добавить пункты вручную.": "The assistant is offline. You can add items manually.",
    "Добавьте пункты вручную или составьте итоги с помощником.": "Add items manually or ask the assistant to summarize the meeting.",
    "Редактировать итоги": "Edit results",
    "Проверьте исправленную реплику": "Check the corrected source",
    "Включить заметки в задачу": "Include notes in the task",
    "Новый выбор заменит текст черновика.": "Preparing a new draft will replace your edits.",
    "Выбрано пунктов: {count}": "Items selected: {count}",
    "Открыть черновик": "Open draft",
    "Подготовить задачу": "Prepare task",
    "Написать задачу вручную": "Write a task manually",
    "Сократите текст до 100 000 символов вместе с названием.": "Shorten the task to 100,000 characters including the title.",
    "Проверьте черновики по репликам. Отметьте только то, что войдёт в задачу.": "Check drafts against the transcript. Select only what belongs in the task.",
    "В итоге нет отдельных пунктов. Можно добавить их вручную.": "No individual items were found. You can add them manually.",
    "При открытии списка кратко включаем микрофон. Звук не сохраняется.": "Opening this list briefly accesses the microphone. No audio is saved.",
    "Ищем микрофоны…": "Finding microphones…",
    "Разрешите доступ к микрофону в настройках Windows и попробуйте ещё раз.": "Allow microphone access in Windows settings and try again.",
    "Не найден микрофон. Подключите устройство и попробуйте ещё раз.": "No microphone found. Connect a device and try again.",
    "Не удалось проверить микрофоны. Проверьте подключение устройства и повторите попытку.": "Could not check microphones. Check the device connection and try again.",
    "Проверка микрофона заняла слишком много времени. Попробуйте ещё раз.": "Checking the microphone took too long. Please try again.",
    ...semanticCatalog.en,
    "Встреча": "Meeting",
    "Скопировать название": "Copy title",
    "Название скопировано": "Title copied",
    "Сохранить Markdown": "Save Markdown",
    "Файл Markdown сохранён": "Markdown file saved",
    "Сохранение отменено": "Save canceled",
    "Не удалось сохранить файл. Попробуйте ещё раз.": "Could not save the file. Try again.",
    "Чат может выбрать своё название. В Markdown название станет заголовком.": "Your chat app may choose its own title. Markdown uses this title as the heading.",
    "Для Markdown оставьте два символа перед названием.": "Leave room for two extra characters before the title in Markdown.",
    "Проверьте текст перед копированием или сохранением.": "Review the text before copying or saving.",
    "Вид встречи": "Meeting layout",
    "Ответы в ленте под репликами": "Replies below the transcript lines",
    "Расшифровка и помощник рядом": "Transcript and assistant side by side",
    "Не удалось загрузить настройки.": "Could not load settings.",
    "Читает файлы проекта: {count}…": "Reading project files ({count})…",
    "Читает файлы проекта…": "Reading project files…",
    "Изучает проект…": "Reviewing the project…",
    "Разбирает вопрос…": "Analyzing the question…",
    "Составляет итоги…": "Summarizing the meeting…",
    "Готовит ответ…": "Preparing a reply…",
    "Не удалось получить состояние LazyCall.": "Could not load the meeting status.",
    "Не удалось запросить подсказку.": "Could not request a suggestion.",
    "Не удалось остановить ответ.": "Could not stop the reply.",
    "Codex не подключён": "Codex disconnected",
    "Codex подключён": "Codex connected",
    "Подключаем Codex…": "Connecting to Codex…",
    "Войдите в Codex": "Sign in to Codex",
    "Завершите вход в браузере": "Finish signing in through your browser",
    "Папка и документы сохраняются для следующих встреч проекта.": "Folder and documents are kept for future meetings in this project.",
    "Сохраняются для следующих встреч без проекта.": "Kept for future meetings without a project.",
    "К выбору окна": "Choose meeting window", "Окно выбирается перед началом новой встречи.": "The meeting window is chosen before a new meeting starts.", "Кадр появится после начала встречи.": "A preview will appear when the meeting starts.",
    "Модель не найдена. Переустановите LazyCall или повторите загрузку компонентов.": "The speech model is missing. Reinstall LazyCall or retry the component download.",
    "Папка проекта недоступна": "Project folder is unavailable", "Папка подключена": "Folder connected", "Папка проекта не подключена": "Project folder is not connected", "обзор передан": "overview shared", "обзор не подготовлен": "overview not prepared", "документов: {count}": "documents: {count}", "Проект: {name}": "Project: {name}",
    "Здесь появится вариант ответа собеседнику.": "A suggested answer for the participant will appear here.", "Войдите через ChatGPT, чтобы получать подсказки.": "Sign in with ChatGPT to get suggestions.", "Для подсказок отправляем в Codex текст встречи, заметки, выбранные файлы и кадр экрана. Расшифровка работает без входа.": "To provide suggestions, LazyCall sends the meeting transcript, notes, selected files, and a screen frame to Codex. Transcription works without sign-in.",
    "Ваш запрос": "Your request", "Итоги (черновик)": "Results (draft)", "Проверка": "Research", "Можно ответить": "Suggested answer", "Ответ без текста.": "Answer without text.", "Ответ прерван. Можно отправить запрос ещё раз.": "The answer was interrupted. You can send the request again.", "Помоги ответить": "Help me answer", "Подвести итоги встречи": "Summarize the meeting", "К последнему ответу": "To latest answer", "Вопрос по записи": "Question about the recording", "Например: что уточнить по итогам?": "For example: what should be clarified in the results?", "Например: что уточнить про сроки?": "For example: what should be clarified about the timeline?", "Спросить по записи": "Ask about the recording", "Помощник не подключён. ": "Assistant is not connected. ",
    "Материалы встречи": "Meeting materials", "Экран и файлы": "Screen & files", "Цель встречи": "Meeting goal", "Что нужно решить?": "What should be resolved?", "Дополнительные документы": "Additional documents", "Добавить документ": "Add document", "Экран": "Screen", "Окно ещё не выбрано.": "No window is selected yet.", "Кадр сейчас": "Capture now", "Выбранное окно созвона": "Selected meeting window",
    "Сохранённые встречи": "Saved meetings", "Здесь будут сохранённые встречи.": "Saved meetings will appear here.", "Все проекты": "All projects", "Встречи": "Meetings", "Без проекта": "No project", "Новый проект": "New project", "Проекты": "Projects", "Изменить проект": "Edit project", "Название": "Name", "Описание (необязательно)": "Description (optional)", "Введите название проекта.": "Enter a project name.", "Назад": "Back", "Создать проект": "Create project", "Изменить": "Edit",
    "Контекст проекта": "Project context", "Папка проекта": "Project folder", "Сменить папку": "Change folder", "Подключить папку": "Connect folder", "Сменить": "Change", "Отключить папку": "Disconnect folder", "Помощник читает файлы по запросу. Код не изменяется.": "The assistant reads files when needed. It does not change code.", "Папка недоступна. Подключите её заново или выберите другую.": "The folder is unavailable. Reconnect it or choose another.", "Выберите корень репозитория. Отмечать файлы вручную не нужно.": "Choose the repository root. You do not need to select files manually.", "Обзор": "Overview", "Подготовить обзор": "Prepare overview", "Описание проекта": "Project description", "Папка подключена. Войдите через ChatGPT для работы помощника.": "Folder connected. Sign in with ChatGPT to use the assistant.",
    "Покажи проект. Давай выясним, что вы там с нейронкой написали.": "Show us the project. Let’s figure out what you and the AI built.",
    "Продолжить": "Continue", "Пауза": "Pause", "Расшифровка исправлена. Прежние итоги устарели.": "The transcript was edited. Earlier results are outdated.", "Проверить итоги": "Review results", "Расшифровка встречи": "Meeting transcript", "Исправить": "Edit", "Решения, задачи и открытые вопросы": "Decisions, tasks, and open questions", "Короткий ответ на последнюю реплику собеседника": "A short answer to the latest participant message", "Дождитесь реплики собеседника": "Wait for a participant message", "Задайте вопрос по записи или откройте итоги встречи.": "Ask a question about the recording or open the meeting results.", "Подключаем помощника…": "Connecting assistant…", "Цель встречи, выбранные файлы и экран": "Meeting goal, selected files, and screen", "Закрыть материалы": "Close materials", "Экран созвона": "Meeting screen", "Завершите текущую встречу, чтобы открыть другую": "Finish the current meeting to open another", "Открыть сохранённую встречу": "Open a saved meeting", "Закрыть список встреч": "Close meeting list", " — восстановлена после закрытия": " — recovered after closing", "Завершите текущую операцию": "Finish the current operation", "Выбрать или изменить проект": "Choose or edit a project",
    "Подтверждённые решения и задачи попадут в контекст следующих встреч проекта.": "Confirmed decisions and tasks will be used as context for the project’s next meetings.", "Закрыть итоги": "Close results", "Обновить итог": "Refresh results", "Подвести промежуточный итог": "Create interim results", "Составить итоги": "Create results", "Краткий итог": "Summary", "Текст итога": "Result text",
    "Обновления LazyCall": "LazyCall updates", "Установлена версия {version}": "Installed version {version}", "Проверяем наличие новой версии…": "Checking for a new version…", "Доступна версия {version}": "Version {version} is available", "Версия {version} готова к установке": "Version {version} is ready to install", "Скачиваем версию {version} — {percent}%": "Downloading version {version} — {percent}%", "Загрузка обновления": "Downloading update", "{current} of {total} MB": "{current} of {total} MB", "Скачать обновление": "Download update", "Встречи и настройки сохранятся. LazyCall закроется на время установки.": "Meetings and settings will be kept. LazyCall will close while installing.", "Сначала завершите запись.": "Finish recording first.", "Закрыть LazyCall и установить": "Close LazyCall and install", "Подождите…": "Please wait…", "Повторить проверку": "Check again", "Проверить обновления": "Check for updates", "Новые версии скачиваются по вашему нажатию. Во время записи приложение не обновляется.": "New versions download only when you choose. The app does not update during a recording.",
    "Канал обновлений ещё не подключён": "The update channel is not configured yet", "Установлена актуальная версия": "You have the latest version", "Можно проверить наличие новой версии": "You can check for a new version", "Не удалось получить обновление. Проверьте подключение и повторите попытку.": "Could not get the update. Check your connection and try again.", "Не удалось проверить обновления. Повторите попытку позже.": "Could not check for updates. Try again later.", "Загрузка не завершена. Проверьте обновления и повторите попытку.": "The download did not finish. Check for updates and try again.",
    "Не удалось получить состояние обновлений": "Could not get update status", "Не удалось выполнить действие": "Could not complete the action",
    "Не удалось сохранить реплику.": "Could not save the message.", "Не удалось загрузить список моделей.": "Could not load the model list.", "Не удалось сохранить настройки. Попробуйте ещё раз.": "Could not save settings. Try again.", "Не удалось открыть компактное окно.": "Could not open the compact window.", "Не удалось открыть материалы встречи.": "Could not open meeting materials.", "Не удалось сохранить цель встречи.": "Could not save the meeting goal.", "Не удалось прочитать сохранённые встречи.": "Could not read saved meetings.", "Не удалось открыть встречу. Попробуйте ещё раз.": "Could not open the meeting. Try again.", "Не удалось сохранить итоги.": "Could not save results.", "Добавьте текст пункта.": "Add item text.", "Сохраните или отмените изменения перед закрытием.": "Save or discard changes before closing.", "Не удалось подключить помощника.": "Could not connect the assistant.", "Не удалось прочитать проекты.": "Could not read projects.", "Не удалось прочитать контекст.": "Could not read project context.", "Разбор остановлен.": "Overview stopped.", "Не удалось подготовить обзор.": "Could not prepare the overview.", "Не удалось подключить папку.": "Could not connect the folder.", "Не удалось отключить папку.": "Could not disconnect the folder.", "Не удалось сохранить обзор.": "Could not save the overview.", "Не удалось открыть вход.": "Could not open sign-in.",
    "Не удалось проверить Codex.": "Could not check Codex.", "Не удалось подключить Codex. Завершите запись и проверьте выбранный файл.": "Could not connect Codex. Finish the recording and check the selected file.", "Не удалось открыть инструкцию установки.": "Could not open installation instructions.",
    "Исправить реплику": "Edit message", "Закрыть исправление": "Close editor", "Текст реплики": "Message text", "Исходное распознавание": "Original transcription", "Оригинал сохранится. Итоги и связанные пункты будут отмечены для проверки.": "The original will remain saved. Results and related items will be marked for review.",
    "Завершите встречу, чтобы изменить распознавание.": "Finish the meeting to change transcription settings.", "Движок": "Engine", "Устройство": "Device", "Видеокарта NVIDIA": "NVIDIA GPU", "Процессор": "CPU", "В Codex передаются текст встречи, заметки и нужные фрагменты подключённого проекта.": "The meeting transcript, notes, and relevant parts of the connected project are sent to Codex.", "Загрузка…": "Loading…", "Открыть папку": "Open folder", "Не удалось открыть папку встреч.": "Could not open the meetings folder.",
    "Добавьте требования, описание сервиса или договорённости. Например: .md или .txt.": "Add requirements, a service description, or agreements. For example: .md or .txt.", "Убрать файл ": "Remove file ", "Кадр обновляется при изменениях окна.": "The frame updates when the window changes.", "Системный звук включает другие приложения на том же устройстве вывода.": "System audio includes other applications on the same output device.",
    "Речь ещё не распознана.": "Speech has not been transcribed yet.", "В записи нет распознанной речи.": "There is no transcribed speech in the recording.", "Пока нет расшифровки.": "There is no transcript yet.", "Возобновите запись в основном окне, чтобы распознать речь.": "Resume recording in the main window to transcribe speech.", "Реплики появятся по ходу разговора. После этого можно составить итог.": "Messages will appear as the conversation proceeds. You can then create results.", "Запишите разговор, чтобы составить итог.": "Record a conversation to create results.", "Расшифровка исправлена: прежние итоги устарели. Обновите краткий итог и проверьте отмеченные пункты.": "The transcript was edited, so earlier results are outdated. Refresh the summary and review marked items.", "Вернуться к записи": "Return to recording", "Помощник занят. Подождите завершения текущей задачи.": "The assistant is busy. Wait for the current task to finish.", "Сначала сохраните изменения.": "Save your changes first.", "Подключите помощника, чтобы составить итоги автоматически. Пункты можно добавить и вручную.": "Connect the assistant to create results automatically. You can also add items manually.", "Будет использована уже распознанная часть записи.": "The already transcribed part of the recording will be used.", "Черновики помощника требуют проверки перед подтверждением.": "Assistant drafts require review before confirmation.", "Реплика-основание исправлена. Проверьте пункт перед повторным подтверждением.": "The source message was edited. Review the item before confirming it again.", "Реплики-основания": "Source messages", "Реплики появятся в расшифровке.": "Messages will appear in the transcript.", "Без привязки к реплике": "Not linked to a message",
    "Звук и кадры не поступают": "Audio and frames are paused", "Прочитано файлов: {count}": "Files read: {count}", "Время: {time}": "Time: {time}", "Остановить разбор": "Stop overview", "Читаем файлы проекта": "Reading project files", "Изучаем устройство проекта": "Studying project structure", "Составляем обзор": "Writing overview", "Подключаем помощника": "Connecting assistant",
    "Готовим распознавание…": "Preparing transcription…", "Распознавание готово": "Transcription is ready", "Распознавание не готово": "Transcription is unavailable", "Распознавание отстаёт": "Transcription is behind", "Распознаём речь": "Transcribing speech", "Слушаем…": "Listening…", "Обрабатываем последние фразы…": "Processing the last phrases…", "Речь не распознана.": "Speech was not transcribed.", "Реплики появятся во время встречи.": "Messages will appear during the meeting.", "Исправлено": "Edited", "Исходное распознавание сохранено": "Original transcription is saved", "Исправить реплику ": "Edit message ", "К последней реплике": "To latest message", "Заметки встречи": "Meeting notes", "Кадр пока недоступен. Повторите через секунду.": "The frame is not available yet. Try again in a second.",
    "Идёт встреча": "Meeting in progress", "Запись на паузе": "Recording paused", "Подключение": "Connecting", "Завершение встречи": "Finishing meeting", "Загружаем распознавание…": "Loading transcription…", "Модель не установлена": "Model is not installed", "Распознавание недоступно": "Transcription is unavailable", "Не сохранено": "Not saved", "Проверяем Whisper…": "Checking Whisper…", "Проверяем локальную модель…": "Checking the local model…", "Модель ещё не установлена. Запусти yarn setup:whisper.": "The local model is not installed. Open the setup guide to install it.", "Загружаем Whisper на видеокарте…": "Loading Whisper on the GPU…", "Загружаем Whisper на процессоре…": "Loading Whisper on the CPU…", "Локальное распознавание готово. Используется видеокарта.": "Local transcription is ready. Using the GPU.", "Локальное распознавание готово. Используется процессор.": "Local transcription is ready. Using the CPU.",
    "in Codex": "in Codex", "Подключение даёт Codex доступ на чтение сохранённых встреч и материалов проектов. В любом локальном чате можно попросить найти встречу и разобрать итоги.": "The connection gives Codex read-only access to saved meetings and project materials. In any local chat, you can ask it to find a meeting and review the results.", "Открыть подключение": "Open connection", "Подключить LazyCall": "Connect LazyCall", "Отключить доступ": "Disconnect access", "Продолжить работу с записью": "Continue working with the recording", "Продолжить в Codex": "Continue in Codex", "Закрыть передачу в Codex": "Close transfer to Codex", "Новый чат": "New chat", "Откроется черновик с расшифровкой, заметками, итогами и выбранными материалами проекта.": "A draft with the transcript, notes, results, and selected project materials will open.", "Открыть новый чат": "Open new chat", "Существующий чат": "Existing chat",
    "Проверьте черновик задачи и скопируйте только нужный текст. Затем вставьте его в свой чат.": "Review your task draft and copy only the text you want to paste into your chat.",
    "Перейти к задаче": "Review task",
    "В Codex подготовлен черновик с материалами записи. Отправьте его, чтобы продолжить.": "A draft with the meeting materials is ready in Codex. Send it to continue.",
    "Итоги встречи": "Meeting results", "Решения": "Decisions", "Задачи": "Tasks", "Открытые вопросы": "Open questions", "Добавить пункт вручную": "Add item manually", "Решение": "Decision", "Задачу": "Task", "Вопрос": "Question", "Подтверждено": "Confirmed", "Отклонено": "Rejected", "Черновик": "Draft", "Без текста": "No text", "Сохранить": "Save", "Отменить": "Cancel", "Готово": "Done", "Подтвердить": "Confirm", "Отклонить": "Reject", "Исполнитель": "Assignee", "Срок": "Due date", "Не указан": "Not specified", "Сформулируйте пункт": "Write the item",
    "Расшифровка": "Transcript", "Заметки": "Notes", "Вы": "You", "Собеседники": "Participants", "Записать важное…": "Write down something important…", "Сохранено": "Saved", "Сохраняем…": "Saving…", "Встреча завершена": "Meeting ended", "Новая встреча": "New meeting", "Начать встречу": "Start meeting", "Микрофон": "Microphone", "Окно созвона": "Meeting window", "По умолчанию": "Default", "Выберите окно созвона": "Choose a meeting window", "Обновить": "Refresh"
    ,"Открываем встречу…": "Opening meeting…", "Подсказки поверх созвона: Ctrl+Alt+Space": "Suggestions over the call: Ctrl+Alt+Space", "Мини-окно": "Mini window", "Сохранить расшифровку и заметки в Markdown": "Save transcript and notes as Markdown", "Экспорт": "Export", "Завершённая запись": "Finished recording", "Встреча сохранена": "Meeting saved", "Запись завершена с ошибкой": "Recording ended with an error", "Составляем итоги…": "Creating results…", "Дождитесь ответа или остановите его": "Wait for the answer or stop it", "Подготовить новую встречу": "Prepare a new meeting", "Источники встречи": "Meeting sources", "Микрофон {number}": "Microphone {number}", "Ищем доступные окна…": "Finding available windows…", "Откройте окно созвона": "Open a meeting window", "Весь экран: ": "Entire screen: ", "Завершить": "Finish", "Подключаем…": "Connecting…", "Завершаем…": "Finishing…"
    ,"Start recording in the main window — suggestions will appear here.": "Start recording in the main window — suggestions will appear here.",
    "Recording is paused. Resume it to request a suggestion.": "Recording is paused. Resume it to request a suggestion.",
    "Recording is finished. Open LazyCall to view results and continue.": "Recording is finished. Open LazyCall to view results and continue.",
    "A suggestion will be available after the assistant connects.": "A suggestion will be available after the assistant connects.",
    "Waiting for a participant message to suggest an answer.": "Waiting for a participant message to suggest an answer.",
    "LazyCall suggestions": "LazyCall suggestions", "Connecting meeting state…": "Connecting meeting state…", "Answer at {time}": "Answer at {time}",
    "Could not copy the answer.": "Could not copy the answer.", "Assistant is busy": "Assistant is busy", "{key} — show or hide": "{key} — show or hide",
    "{key} — unavailable or occupied": "{key} — unavailable or occupied", "{key} — suggest answer": "{key} — suggest answer", "Escape — hide window.": "Escape — hide window."
  }
};

type I18nValue = { locale: ResolvedLocale; preference: LocalePreference; setPreference: (next: LocalePreference) => void; t: (key: string, vars?: Record<string, string | number>) => string };
const I18nContext = createContext<I18nValue | null>(null);

function interpolate(value: string, vars?: Record<string, string | number>) { return value.replace(/\{(\w+)\}/g, (_, key) => String(vars?.[key] ?? "")); }
export function I18nProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<LocalePreference>("system");
  const locale = resolveLocale(preference);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const value = useMemo<I18nValue>(() => ({ locale, preference, setPreference, t: (key, vars) => interpolate(translationCatalog[locale][key] || translationCatalog.ru[key] || key, vars) }), [locale, preference]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("I18nProvider is missing");
  return context;
}
