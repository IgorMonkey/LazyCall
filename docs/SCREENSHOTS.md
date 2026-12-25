# LazyCall screenshot gallery

[Русский](SCREENSHOTS.ru.md)

A fictional order-search conversation. The language matches this page; each capture has a light and dark pair. No real meeting, repository, account, or provider material is shown.

The [layout guidelines](UI_GUIDELINES.md) describe the shared pane grid, dialog scrolling and the design references used for this interface.

## Selected synthetic English demo

These eight captures follow a fictional team through a repeat meeting about order search. They switch between the paired light and dark captures with the reader’s theme preference.

### Returning to a project

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-en-dark.png?v=3370ec7b746b"><img src="screenshots/readme-recap-en-light.png?v=321633e78d9b" alt="Previous project results with the source quote expanded" width="960"></picture>

### Meeting timeline

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-en-dark.png?v=0b19e3e0fcc3"><img src="screenshots/readme-main-en-light.png?v=a3b8d44d0ca5" alt="Synthetic English order-search transcript and access-check reply" width="960"></picture>

### Pinned suggestion

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-en-dark.png?v=95e2934a55ca"><img src="screenshots/readme-pinned-en-light.png?v=992cb8a3c40f" alt="Assistant reply next to its source message" width="960"></picture>

### Split view

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-en-dark.png?v=48890dda4b4b"><img src="screenshots/readme-split-en-light.png?v=8d7b145b8fd4" alt="The same conversation in two panes" width="960"></picture>

### Project context

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-en-dark.png?v=f693a08c1ced"><img src="screenshots/readme-context-en-light.png?v=8c50ce4c81e8" alt="Synthetic English project folder and repository overview" width="960"></picture>

### Meeting outcomes

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-en-dark.png?v=54e7aa2f2099"><img src="screenshots/readme-results-en-light.png?v=c1fb8dd97893" alt="Synthetic English decision, task, and open question" width="960"></picture>

### Compact window

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-en-dark.png?v=62123ce52b8c"><img src="screenshots/readme-compact-en-light.png?v=e77c9fe343e6" alt="Synthetic English compact reply" width="404"></picture>

### Onboarding

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-en-dark.png?v=d91ab5686553"><img src="screenshots/readme-onboarding-en-light.png?v=87f6e86ca9cc" alt="English onboarding, step three" width="560"></picture>

<details>
<summary>Fixture coverage and regeneration</summary>

Run `node scripts/build-screenshot-gallery.cjs` to regenerate the complete local review gallery at `release/maintainer-review/full-gallery/index.html`; `index.json` beside it is the machine-readable manifest. It uses local Playwright fixtures only.

- Main flow: idle, live, paused, saved meeting, transcript correction, follow-to-latest behavior, and responsive header/More menu.
- Assistant: empty/disconnected, project-reading stream, answer, retryable error, installed/missing Codex, and update-channel states.
- Materials, projects, meetings/history, outcomes, all settings tabs, Russian and English, light and dark themes, all onboarding steps, and compact-window states.
</details>
