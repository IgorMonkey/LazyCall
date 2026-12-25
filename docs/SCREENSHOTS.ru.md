# Галерея скриншотов LazyCall

[English](SCREENSHOTS.md)

[Правила компоновки](UI_GUIDELINES.ru.md): общая сетка панелей, прокрутка диалогов и источники рекомендаций, использованные при оформлении интерфейса.

Вымышленный разговор о поиске заявок. Язык совпадает с этой страницей; у каждого кадра есть светлая и тёмная пара. Реальных встреч, репозиториев, аккаунтов или ответов провайдера здесь нет.

## Выбранный синтетический пример на русском

Восемь кадров показывают повторную встречу вымышленной команды по поиску заявок. При смене темы просмотра они автоматически выбирают парный светлый или тёмный вариант.

### Возврат к проекту

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-ru-dark.png?v=40984de34524"><img src="screenshots/readme-recap-ru-light.png?v=5132b31041db" alt="Прошлые договорённости по поиску заявок с раскрытой репликой" width="960"></picture>

### Лента встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-ru-dark.png?v=37227ab31ed9"><img src="screenshots/readme-main-ru-light.png?v=891e1c745ffc" alt="Синтетическая русская расшифровка и ответ о проверке прав" width="960"></picture>

### Закреплённая подсказка

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-ru-dark.png?v=5a07f3c94d61"><img src="screenshots/readme-pinned-ru-light.png?v=4d7698ea97b2" alt="Ответ помощника рядом с исходной репликой" width="960"></picture>

### Две панели

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-ru-dark.png?v=100cf16be9fb"><img src="screenshots/readme-split-ru-light.png?v=63c00bcaae51" alt="Тот же разговор в двух панелях" width="960"></picture>

### Контекст проекта

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-ru-dark.png?v=c8248e97e5e0"><img src="screenshots/readme-context-ru-light.png?v=2afe5f4a38da" alt="Синтетические русские папка проекта и обзор репозитория" width="960"></picture>

### Итоги встречи

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-ru-dark.png?v=d4f50bc496f7"><img src="screenshots/readme-results-ru-light.png?v=333ccecfa625" alt="Синтетические русские решение, задача и открытый вопрос" width="960"></picture>

### Компактное окно

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-ru-dark.png?v=2e3fd0837243"><img src="screenshots/readme-compact-ru-light.png?v=2f96e22fa052" alt="Синтетическая русская подсказка в компактном окне" width="404"></picture>

### Онбординг

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-ru-dark.png?v=df50f37485ba"><img src="screenshots/readme-onboarding-ru-light.png?v=515996d30e45" alt="Русский онбординг, третий шаг" width="560"></picture>

<details>
<summary>Покрытие фикстурами и пересборка</summary>

Полная локальная галерея пересобирается командой `node scripts/build-screenshot-gallery.cjs` в `release/maintainer-review/full-gallery/index.html`; рядом лежит машиночитаемый `index.json`. Используются только локальные Playwright-фикстуры.

- Основной сценарий: ожидание, запись, пауза, сохранённая встреча, правка расшифровки, следование за последней репликой, адаптивная шапка и меню «Ещё».
- Помощник: пустое/неподключённое состояние, чтение проекта в потоке, ответ, повторяемая ошибка, найденный/отсутствующий Codex и состояния обновления.
- Материалы, проекты, история встреч, итоги, все вкладки настроек, русский и английский, светлая и тёмная темы, все шаги онбординга и состояния компактного окна.
</details>
