# Галерея скриншотов LazyCall

[English](SCREENSHOTS.md)

На снимках из сборки по исходникам команда возвращается к обсуждению поиска заявок. Тема снимков меняется вместе с темой страницы. Все данные вымышлены.

## Возврат к проекту

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-ru-dark.png?v=64272f490b1c"><img src="screenshots/readme-recap-ru-light.png?v=6b06d6f589f1" alt="Прошлые договорённости по поиску заявок с раскрытой репликой" width="960"></picture>

## Сравнение режимов помощника

Выберите режим в шапке встречи или в разделе **Настройки → Вид**. LazyCall запомнит выбор на этом компьютере. Подробности о прокрутке и управлении есть в [правилах компоновки](UI_GUIDELINES.ru.md).

### В ленте

Подсказка появляется под репликой, к которой относится. У вопросов и заметок одно поле ввода.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-ru-dark.png?v=14d4cd459b17"><img src="screenshots/readme-main-ru-light.png?v=75a9c581dade" alt="Синтетическая русская расшифровка и ответ о проверке прав" width="960"></picture>

### Сбоку

Последний ответ виден рядом с расшифровкой. Нажмите на цитату, чтобы вернуться к исходной реплике. Поле ввода остаётся общим.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-ru-dark.png?v=93c1c91d71c0"><img src="screenshots/readme-pinned-ru-light.png?v=65866434ef14" alt="Ответ помощника рядом с исходной репликой" width="960"></picture>

### Классический

У расшифровки и помощника отдельные области прокрутки. Слева можно вести заметки, справа — задавать вопросы.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-ru-dark.png?v=78ffc287cddf"><img src="screenshots/readme-split-ru-light.png?v=99a11d69542b" alt="Тот же разговор в двух панелях" width="960"></picture>

## Контекст проекта

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-ru-dark.png?v=bf1e88348214"><img src="screenshots/readme-context-ru-light.png?v=ea9099a15ee4" alt="Синтетические русские папка проекта и обзор репозитория" width="960"></picture>

## Итоги встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-ru-dark.png?v=26978176a8b9"><img src="screenshots/readme-results-ru-light.png?v=7654e01a5530" alt="Синтетические русские решение, задача и открытый вопрос" width="960"></picture>

### Выбор договорённостей после встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-review-ru-dark.png?v=e14b5bb1d62a"><img src="screenshots/readme-review-ru-light.png?v=e93285192ab1" alt="Выбор договорённостей после встречи" width="960"></picture>

### Черновик задачи для чата или трекера

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-task-ru-dark.png?v=e39d47f53c06"><img src="screenshots/readme-task-ru-light.png?v=6b50ef19deb5" alt="Черновик задачи для чата или трекера" width="960"></picture>

## Компактное окно

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-ru-dark.png?v=2e3fd0837243"><img src="screenshots/readme-compact-ru-light.png?v=2f96e22fa052" alt="Синтетическая русская подсказка в компактном окне" width="404"></picture>

## Помощник и локальные данные

### Текстовый API на локальном сервере

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-api-ru-dark.png?v=8e88cb715ff2"><img src="screenshots/gallery-api-ru-light.png?v=282421c90fbb" alt="Текстовый API на локальном сервере" width="960"></picture>

### Размер журналов и сохранённых кадров

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-storage-ru-dark.png?v=afe5e7bfa5ec"><img src="screenshots/gallery-storage-ru-light.png?v=868ae1ff828e" alt="Размер журналов и сохранённых кадров" width="960"></picture>

### Пример добровольной недельной сводки. Данные никуда не отправляются.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-weekly-ru-dark.png?v=bba7abd6083e"><img src="screenshots/gallery-weekly-ru-light.png?v=c0c8e6e7d226" alt="Пример добровольной недельной сводки. Данные никуда не отправляются." width="960"></picture>

## Знакомство с приложением

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-ru-dark.png?v=a5c70d30af5c"><img src="screenshots/readme-onboarding-ru-light.png?v=5d09ebcd4c27" alt="Русский онбординг, третий шаг" width="560"></picture>

### Восстановление и поддержка

[Настройки модели речи](screenshots/gallery-speech-ru-dark.png?v=d7b353f403c7) и [руководство по локальным моделям](SPEECH_MODELS.ru.md)

[Проверка источников](screenshots/capture-recovery-ru-dark.png?v=16557fd08f4b) | [Задержка распознавания](screenshots/gallery-delay-ru-dark.png?v=2e96b2f98996) | [После сбоя](screenshots/gallery-interrupted-ru-dark.png?v=90f379446ae4) | [Отчёт для поддержки](screenshots/gallery-diagnostics-ru-dark.png?v=6c7106e9d9fc)

<details>
<summary>Покрытие фикстурами и пересборка</summary>

Выполните `yarn build`, затем `node scripts/build-screenshot-gallery.cjs`. Откройте `release/maintainer-review/full-gallery/index.html` или обновите уже открытую страницу. В шапке указано время обновления и видно, пересобрана ли вся галерея. В соседнем `index.json` перечислены снимки и их контрольные суммы.

Первые четыре группы показывают все три режима на русском и английском языках в обеих темах. Нажмите на снимок, чтобы открыть его в полном размере. Дальше можно посмотреть и другие состояния.

- Подготовка к встрече, запись, пауза, сохранённая встреча, правка расшифровки и адаптивная шапка.
- Боковая карточка в ожидании ответа, при ошибке и в узком окне. Отдельно показаны чтение проекта, вход, передача в Codex и загрузка обновления.
- Материалы, проекты, история встреч, итоги, все вкладки настроек, русский и английский, светлая и тёмная темы, все шаги онбординга и состояния компактного окна.
</details>
