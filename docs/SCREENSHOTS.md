# LazyCall screenshot gallery

[Русский](SCREENSHOTS.ru.md)

A fictional order-search conversation. The language matches this page; each capture has a light and dark pair. No real meeting, repository, account, or provider material is shown.

The [layout guidelines](UI_GUIDELINES.md) describe the shared pane grid, dialog scrolling and the design references used for this interface.

## Selected synthetic English demo

These seven captures follow a fictional team through a repeat meeting about order search. They switch between the paired light and dark captures with the reader’s theme preference.

### Returning to a project

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-en-dark.png?v=c551e40d5eae"><img src="screenshots/readme-recap-en-light.png?v=b13ac00b6d44" alt="Previous project results with the source quote expanded" width="960"></picture>

### Meeting timeline

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-en-dark.png?v=65fbf5639eed"><img src="screenshots/readme-main-en-light.png?v=a6c2989b5d37" alt="Synthetic English order-search transcript and access-check reply" width="960"></picture>

### Split view

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-en-dark.png?v=b6829e7c136b"><img src="screenshots/readme-split-en-light.png?v=8fde648bc368" alt="The same conversation in two panes" width="960"></picture>

### Project context

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-en-dark.png?v=700734609149"><img src="screenshots/readme-context-en-light.png?v=7e2c4cfd35ed" alt="Synthetic English project folder and repository overview" width="960"></picture>

### Meeting outcomes

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-en-dark.png?v=e8792cfc6f40"><img src="screenshots/readme-results-en-light.png?v=299dda4782fe" alt="Synthetic English decision, task, and open question" width="960"></picture>

### Compact window

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-en-dark.png?v=d10d9a4f9a5a"><img src="screenshots/readme-compact-en-light.png?v=b88094c4ef91" alt="Synthetic English compact reply" width="404"></picture>

### Onboarding

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-en-dark.png?v=0767e9e59bbd"><img src="screenshots/readme-onboarding-en-light.png?v=f2dd186eea97" alt="English onboarding, step three" width="560"></picture>

<details>
<summary>Fixture coverage and regeneration</summary>

Run `node scripts/build-screenshot-gallery.cjs` to regenerate the complete local review gallery at `release/maintainer-review/full-gallery/index.html`; `index.json` beside it is the machine-readable manifest. It uses local Playwright fixtures only.

- Main flow: idle, live, paused, saved meeting, transcript correction, follow-to-latest behavior, and responsive header/More menu.
- Assistant: empty/disconnected, project-reading stream, answer, retryable error, installed/missing Codex, and update-channel states.
- Materials, projects, meetings/history, outcomes, all settings tabs, Russian and English, light and dark themes, all onboarding steps, and compact-window states.
</details>
