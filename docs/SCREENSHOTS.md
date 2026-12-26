# LazyCall screenshot gallery

[Русский](SCREENSHOTS.ru.md)

These screenshots from a source build show a fictional team's follow-up meeting about order search. Each image matches your light or dark theme. All data is synthetic.

## Returning to a project

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-en-dark.png?v=680a09ce3e80"><img src="screenshots/readme-recap-en-light.png?v=6d0353e237ee" alt="Previous project results with the source quote expanded" width="960"></picture>

## Compare assistant layouts

Choose a layout from the meeting header or under **Settings → Appearance**. LazyCall remembers your choice on this device. The [layout guidelines](UI_GUIDELINES.md) cover scrolling and interaction.

### Inline replies

Read each suggestion below the question it answers. Use the same input for questions and notes.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-en-dark.png?v=e7bae4ec8348"><img src="screenshots/readme-main-en-light.png?v=d91cd3e18520" alt="Synthetic English order-search transcript and access-check reply" width="960"></picture>

### Reply sidebar

The latest reply appears beside the transcript. Select its quote to return to the original line. Questions and notes still share one input.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-en-dark.png?v=6ecefc9a4c25"><img src="screenshots/readme-pinned-en-light.png?v=9f4cf0f70f83" alt="Assistant reply next to its source message" width="960"></picture>

### Split view

The transcript and assistant scroll independently, with a notes field on the left and a question field on the right.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-en-dark.png?v=00d048c8a97a"><img src="screenshots/readme-split-en-light.png?v=7ba06be9dc66" alt="The same conversation in two panes" width="960"></picture>

## Project context

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-en-dark.png?v=49468e7f550b"><img src="screenshots/readme-context-en-light.png?v=d98eb80ded14" alt="Synthetic English project folder and repository overview" width="960"></picture>

## Meeting outcomes

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-en-dark.png?v=407daf873249"><img src="screenshots/readme-results-en-light.png?v=346295d7db78" alt="Synthetic English decision, task, and open question" width="960"></picture>

### Choosing agreements after the meeting

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-review-en-dark.png?v=726dd3e43c11"><img src="screenshots/readme-review-en-light.png?v=c4d188d5ff66" alt="Choosing agreements after the meeting" width="960"></picture>

### Meeting screenshots

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-frames-en-dark.png?v=19298363e31a"><img src="screenshots/readme-frames-en-light.png?v=86fe0cb9f05d" alt="Five screenshots of an API walkthrough with a nearby quote and a task selection" width="960"></picture>

### Task draft for a chat or tracker

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-task-en-dark.png?v=0ad09db33a98"><img src="screenshots/readme-task-en-light.png?v=27e6a83ce5f1" alt="Task draft for a chat or tracker" width="960"></picture>

## Compact window

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-en-dark.png?v=62123ce52b8c"><img src="screenshots/readme-compact-en-light.png?v=e77c9fe343e6" alt="Synthetic English compact reply" width="404"></picture>

## Assistant and local data

### Text-only API on a local server

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-api-en-dark.png?v=995f5266b365"><img src="screenshots/gallery-api-en-light.png?v=7f541016cda4" alt="Text-only API on a local server" width="960"></picture>

### Storage used by journals and captured frames

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-storage-en-dark.png?v=a5b4c4d6e654"><img src="screenshots/gallery-storage-en-light.png?v=3d1e7bc49c29" alt="Storage used by journals and captured frames" width="960"></picture>

### Optional weekly report with a synthetic example. Nothing is sent.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-weekly-en-dark.png?v=ba36c21ba4eb"><img src="screenshots/gallery-weekly-en-light.png?v=4e706fefd30d" alt="Optional weekly report with a synthetic example. Nothing is sent." width="960"></picture>

## Onboarding

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-en-dark.png?v=66485a93f54a"><img src="screenshots/readme-onboarding-en-light.png?v=c0f1aa92f0f2" alt="English onboarding, step three" width="560"></picture>

### Recovery and support

[Speech model settings](screenshots/gallery-speech-en-dark.png?v=e3c466dd990d) and [offline model guide](SPEECH_MODELS.md)

[Check audio sources](screenshots/capture-recovery-en-dark.png?v=43a1ff7ac442) | [Recognition delay](screenshots/gallery-delay-en-dark.png?v=f8e4ec0b1ab9) | [After a crash](screenshots/gallery-interrupted-en-dark.png?v=9812695e2c84) | [Report preview](screenshots/gallery-diagnostics-en-dark.png?v=34ccb1af9978)

<details>
<summary>Fixture coverage and regeneration</summary>

Run `yarn build` and then `node scripts/build-screenshot-gallery.cjs` to regenerate the full local gallery. Open `release/maintainer-review/full-gallery/index.html` and reload the page if already open. The header shows the refresh time and whether the run covered the whole gallery. The adjacent `index.json` lists each capture and its checksum.

The first four groups compare the same three layouts in Russian and English, in dark and light themes. Open any image at full size. The gallery also covers the following states.

- Meeting preparation, recording, pause, saved meeting, transcript correction and the responsive header.
- Side card while waiting, after an error and in a narrow window. Other views include project reading, sign-in, Codex handoff and update progress.
- Materials, projects, meetings/history, outcomes, all settings tabs, Russian and English, light and dark themes, all onboarding steps, and compact-window states.
</details>
