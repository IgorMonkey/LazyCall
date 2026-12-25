# Галерея скриншотов LazyCall

[English](SCREENSHOTS.md)

[Правила компоновки](UI_GUIDELINES.ru.md): общая сетка панелей, прокрутка диалогов и источники рекомендаций, использованные при оформлении интерфейса.

Вымышленный разговор о поиске заявок. Язык совпадает с этой страницей; у каждого кадра есть светлая и тёмная пара. Реальных встреч, репозиториев, аккаунтов или ответов провайдера здесь нет.

## Выбранный синтетический пример на русском

Семь кадров показывают повторную встречу вымышленной команды по поиску заявок. При смене темы просмотра они автоматически выбирают парный светлый или тёмный вариант.

### Возврат к проекту

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-ru-dark.png?v=657f41caa043"><img src="screenshots/readme-recap-ru-light.png?v=c1dce6ff021f" alt="Прошлые договорённости по поиску заявок с раскрытой репликой" width="960"></picture>

### Лента встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-ru-dark.png?v=44c96d36a8b4"><img src="screenshots/readme-main-ru-light.png?v=68d569d19da6" alt="Синтетическая русская расшифровка и ответ о проверке прав" width="960"></picture>

### Две панели

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-ru-dark.png?v=8c098514ff3d"><img src="screenshots/readme-split-ru-light.png?v=f9e94d2a631c" alt="Тот же разговор в двух панелях" width="960"></picture>

### Контекст проекта

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-ru-dark.png?v=be531ac6efe0"><img src="screenshots/readme-context-ru-light.png?v=d06b02b09460" alt="Синтетические русские папка проекта и обзор репозитория" width="960"></picture>

### Итоги встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-ru-dark.png?v=c5a1856c66ec"><img src="screenshots/readme-results-ru-light.png?v=696dce70894b" alt="Синтетические русские решение, задача и открытый вопрос" width="960"></picture>

### Компактное окно

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-ru-dark.png?v=2e3fd0837243"><img src="screenshots/readme-compact-ru-light.png?v=2f96e22fa052" alt="Синтетическая русская подсказка в компактном окне" width="404"></picture>

### Онбординг

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-ru-dark.png?v=4ebf77d44dc0"><img src="screenshots/readme-onboarding-ru-light.png?v=45c36b06045f" alt="Русский онбординг, третий шаг" width="560"></picture>

<details>
<summary>Покрытие фикстурами и пересборка</summary>

Полная локальная галерея пересобирается командой `node scripts/build-screenshot-gallery.cjs` в `release/maintainer-review/full-gallery/index.html`; рядом лежит машиночитаемый `index.json`. Используются только локальные Playwright-фикстуры.

- Основной сценарий: ожидание, запись, пауза, сохранённая встреча, правка расшифровки, следование за последней репликой, адаптивная шапка и меню «Ещё».
- Помощник: пустое/неподключённое состояние, чтение проекта в потоке, ответ, повторяемая ошибка, найденный/отсутствующий Codex и состояния обновления.
- Материалы, проекты, история встреч, итоги, все вкладки настроек, русский и английский, светлая и тёмная темы, все шаги онбординга и состояния компактного окна.
</details>
