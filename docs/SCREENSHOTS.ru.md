# Галерея скриншотов LazyCall

[English](SCREENSHOTS.md)

[Правила компоновки](UI_GUIDELINES.ru.md): общая сетка панелей, прокрутка диалогов и источники рекомендаций, использованные при оформлении интерфейса.

Вымышленный разговор о поиске заявок. Язык совпадает с этой страницей; у каждого кадра есть светлая и тёмная пара. Реальных встреч, репозиториев, аккаунтов или ответов провайдера здесь нет.

## Выбранный синтетический пример на русском

Семь кадров показывают повторную встречу вымышленной команды по поиску заявок. При смене темы просмотра они автоматически выбирают парный светлый или тёмный вариант.

### Возврат к проекту

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-ru-dark.png?v=730aa6107f94"><img src="screenshots/readme-recap-ru-light.png?v=aa091eb65a82" alt="Прошлые договорённости по поиску заявок с раскрытой репликой" width="960"></picture>

### Лента встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-ru-dark.png?v=01f0e7a0c4ac"><img src="screenshots/readme-main-ru-light.png?v=e3a8789d0477" alt="Синтетическая русская расшифровка и ответ о проверке прав" width="960"></picture>

### Две панели

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-ru-dark.png?v=1dee81b299ba"><img src="screenshots/readme-split-ru-light.png?v=db37c4abfe13" alt="Тот же разговор в двух панелях" width="960"></picture>

### Контекст проекта

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-ru-dark.png?v=a30ac100b73f"><img src="screenshots/readme-context-ru-light.png?v=57c2df9c0f19" alt="Синтетические русские папка проекта и обзор репозитория" width="960"></picture>

### Итоги встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-ru-dark.png?v=42055de0a79d"><img src="screenshots/readme-results-ru-light.png?v=ebe88fdd27f2" alt="Синтетические русские решение, задача и открытый вопрос" width="960"></picture>

### Компактное окно

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-ru-dark.png?v=cec9a748bc55"><img src="screenshots/readme-compact-ru-light.png?v=0a3ba92a29b9" alt="Синтетическая русская подсказка в компактном окне" width="404"></picture>

### Онбординг

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-ru-dark.png?v=a597b000cd66"><img src="screenshots/readme-onboarding-ru-light.png?v=75a9e3c0e91b" alt="Русский онбординг, третий шаг" width="560"></picture>

<details>
<summary>Покрытие фикстурами и пересборка</summary>

Полная локальная галерея пересобирается командой `node scripts/build-screenshot-gallery.cjs` в `release/maintainer-review/full-gallery/index.html`; рядом лежит машиночитаемый `index.json`. Используются только локальные Playwright-фикстуры.

- Основной сценарий: ожидание, запись, пауза, сохранённая встреча, правка расшифровки, следование за последней репликой, адаптивная шапка и меню «Ещё».
- Помощник: пустое/неподключённое состояние, чтение проекта в потоке, ответ, повторяемая ошибка, найденный/отсутствующий Codex и состояния обновления.
- Материалы, проекты, история встреч, итоги, все вкладки настроек, русский и английский, светлая и тёмная темы, все шаги онбординга и состояния компактного окна.
</details>
