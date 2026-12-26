# Галерея скриншотов LazyCall

[English](SCREENSHOTS.md)

На снимках из сборки по исходникам команда возвращается к обсуждению поиска заявок. Тема снимков меняется вместе с темой страницы. Все данные вымышлены.

## Возврат к проекту

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-ru-dark.png?v=7392fe2c7be4"><img src="screenshots/readme-recap-ru-light.png?v=744cfe8975ec" alt="Прошлые договорённости по поиску заявок с раскрытой репликой" width="960"></picture>

## Сравнение режимов помощника

Выберите режим в шапке встречи или в разделе **Настройки → Вид**. LazyCall запомнит выбор на этом компьютере. Подробности о прокрутке и управлении есть в [правилах компоновки](UI_GUIDELINES.ru.md).

### Ответы в ленте

Подсказка появляется под репликой, к которой относится. У вопросов и заметок одно поле ввода.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-ru-dark.png?v=d3611c1616c2"><img src="screenshots/readme-main-ru-light.png?v=31e25faff540" alt="Синтетическая русская расшифровка и ответ о проверке прав" width="960"></picture>

### Ответ сбоку

Последний ответ виден рядом с расшифровкой, а в узком высоком окне над полем ввода. Нажмите на цитату, чтобы вернуться к исходной реплике. Поле ввода остаётся общим.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-ru-dark.png?v=a4a479900701"><img src="screenshots/readme-pinned-ru-light.png?v=cf6860bedc97" alt="Ответ помощника рядом с исходной репликой" width="960"></picture>

### Две панели

У расшифровки и помощника отдельные области прокрутки. Слева можно вести заметки, справа — задавать вопросы. Во время встречи оставьте поле пустым, чтобы получить подсказку к последней реплике собеседника. Введите вопрос, чтобы отправить его вместо этого.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-ru-dark.png?v=b7f75fc3d57d"><img src="screenshots/readme-split-ru-light.png?v=91b7bb0b56eb" alt="Тот же разговор в двух панелях" width="960"></picture>

## Контекст проекта

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-ru-dark.png?v=953183bf3d60"><img src="screenshots/readme-context-ru-light.png?v=4f2526b1259c" alt="Синтетические русские папка проекта и обзор репозитория" width="960"></picture>

## Итоги встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-ru-dark.png?v=35f7a17e6e5e"><img src="screenshots/readme-results-ru-light.png?v=e25368de8943" alt="Синтетические русские решение, задача и открытый вопрос" width="960"></picture>

### Выбор договорённостей после встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-review-ru-dark.png?v=a10ee474e188"><img src="screenshots/readme-review-ru-light.png?v=4db98bb4553d" alt="Выбор договорённостей после встречи" width="960"></picture>

### Кадры встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-capture-ru-dark.png?v=d85510333362"><img src="screenshots/readme-capture-ru-light.png?v=a5a4c31c6ab0" alt="Снимок, серия или клип без звука для выбранного окна" width="960"></picture>

Во время разговора **Снимок** сохраняет один кадр. В меню рядом можно записать клип без звука, сделать серию снимков или включить буфер последних десяти секунд.

На встрече команда открывает отчёт Playwright. Тест запрашивает заказ №4812 из проекта `billing`, хотя заказ принадлежит проекту `storefront`. Вместо ожидаемого ответа `404` без данных тест получил `200` и сведения о заказе. Рядом с кадром видна реплика из обсуждения.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-frames-ru-dark.png?v=16823570ad47"><img src="screenshots/readme-frames-ru-light.png?v=cff31f50bf3e" alt="Тест доступа в Playwright и реплика об ошибке" width="960"></picture>

### Область снимка для задачи

Нажмите **Выделить область**. Обведите нужную часть отчёта мышью или укажите два противоположных угла. Нажмите **Добавить область**, чтобы в задачу попал только этот фрагмент.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-area-ru-dark.png?v=bc5de5116652"><img src="screenshots/readme-area-ru-light.png?v=7140b9b0f541" alt="Выбор фрагмента отчёта Playwright с ошибкой" width="960"></picture>

### Короткий клип без звука

Перемотайте клип до ошибки и нажмите **Стоп-кадр**. В редакторе откроется снимок с отметкой времени этого момента встречи. Можно сразу приложить его к задаче или сначала добавить пометки.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-clip-ru-dark.png?v=c521b017db29"><img src="screenshots/readme-clip-ru-light.png?v=5aa4bc4d6d61" alt="Клип без звука с просмотром отчёта Playwright" width="960"></picture>

### Разметка копии

На снимке нажмите **Разметить**. Укажите стрелкой на неожиданный ответ или обведите его рамкой. Инструмент **Закрыть данные** закрашивает личную информацию непрозрачным прямоугольником. После размытия данные могут остаться читаемыми. Чтобы убрать последнюю пометку, нажмите **Отменить правку** или **Ctrl+Z**.

Нажмите **Добавить копию**. LazyCall сохранит результат в одном файле JPEG и заменит им исходник в списке вложений задачи. Оригинал останется во встрече.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-markup-ru-dark.png?v=b1bfd998a0bc"><img src="screenshots/readme-markup-ru-light.png?v=aa4f23e20dd7" alt="Разметка кадра с ошибкой проверки доступа для задачи" width="960"></picture>

### Проверка перед отправкой в Codex

Выберите снимки без видео и нажмите **Анализ в Codex**. Сверьте области и время, затем нажмите **Отправить в Codex**. Можно вернуться к кадрам, изменить выбор или оставить всё на компьютере.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-analysis-ru-dark.png?v=91bdfe5cd412"><img src="screenshots/readme-analysis-ru-light.png?v=d6fd798d6030" alt="Область перед отправкой в Codex" width="960"></picture>

### Черновик задачи для чата или трекера

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-task-ru-dark.png?v=a372dbcc11ea"><img src="screenshots/readme-task-ru-light.png?v=8d6efcea2b5b" alt="Черновик задачи для чата или трекера" width="960"></picture>

### Проверка задачи перед отправкой в Codex

**Вернуться к задаче** открывает редактор на том же месте. **К итогам встречи** возвращает к списку пунктов. Отправку сообщения вы подтверждаете в самом Codex.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-handoff-ru-dark.png?v=7518c5a50f71"><img src="screenshots/readme-handoff-ru-light.png?v=c32f60c20c7d" alt="Проверка задачи перед отправкой в Codex" width="960"></picture>

## Компактное окно

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-ru-dark.png?v=73dd2f8f3a5d"><img src="screenshots/readme-compact-ru-light.png?v=596e465966b4" alt="Синтетическая русская подсказка в компактном окне" width="404"></picture>

## Помощник и локальные данные

### Текстовый API на локальном сервере

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-api-ru-dark.png?v=e86802417974"><img src="screenshots/gallery-api-ru-light.png?v=287571085d59" alt="Текстовый API на локальном сервере" width="960"></picture>

### Размер журналов и сохранённых кадров

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-storage-ru-dark.png?v=2577afe7076b"><img src="screenshots/gallery-storage-ru-light.png?v=25ff299f19e3" alt="Размер журналов и сохранённых кадров" width="960"></picture>

### Пример добровольной недельной сводки. Данные никуда не отправляются.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-weekly-ru-dark.png?v=42dfa50c1dd3"><img src="screenshots/gallery-weekly-ru-light.png?v=8f6aabc83f89" alt="Пример добровольной недельной сводки. Данные никуда не отправляются." width="960"></picture>

## Знакомство с приложением

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-ru-dark.png?v=cf036f4143aa"><img src="screenshots/readme-onboarding-ru-light.png?v=dc88a0be22b5" alt="Русский онбординг, третий шаг" width="560"></picture>

### Восстановление и поддержка

[Настройки модели речи](screenshots/gallery-speech-ru-dark.png?v=ec4001769388) и [руководство по локальным моделям](SPEECH_MODELS.ru.md)

[Проверка источников](screenshots/capture-recovery-ru-dark.png?v=87c77ef04a04) | [Задержка распознавания](screenshots/gallery-delay-ru-dark.png?v=ddc42fa726a8) | [После сбоя](screenshots/gallery-interrupted-ru-dark.png?v=dcba081ae8fc) | [Отчёт для поддержки](screenshots/gallery-diagnostics-ru-dark.png?v=26d00a3d1265)

<details>
<summary>Покрытие фикстурами и пересборка</summary>

Выполните `yarn build`, затем `node scripts/build-screenshot-gallery.cjs`. Откройте `release/maintainer-review/full-gallery/index.html` или обновите уже открытую страницу. В шапке указано время обновления и видно, пересобрана ли вся галерея. В соседнем `index.json` перечислены снимки и их контрольные суммы.

Первые четыре группы показывают все три режима на русском и английском языках в обеих темах. Нажмите на снимок, чтобы открыть его в полном размере. Дальше можно посмотреть и другие состояния.

- Подготовка к встрече, запись, пауза, сохранённая встреча, правка расшифровки и адаптивная шапка.
- Боковая карточка в ожидании ответа, при ошибке и в узком окне. Отдельно показаны чтение проекта, вход, передача в Codex и загрузка обновления.
- Материалы, проекты, история встреч, итоги, все вкладки настроек, русский и английский, светлая и тёмная темы, все шаги онбординга и состояния компактного окна.
</details>
