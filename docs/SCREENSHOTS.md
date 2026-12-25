# LazyCall screenshot gallery

[Русский](SCREENSHOTS.ru.md)

These screenshots from a source build show a fictional team's follow-up meeting about order search. Each image matches your light or dark theme. All data is synthetic.

## Returning to a project

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-en-dark.png?v=9913fb8d9bcb"><img src="screenshots/readme-recap-en-light.png?v=919697c47285" alt="Previous project results with the source quote expanded" width="960"></picture>

## Compare assistant layouts

Choose a layout from the meeting header or under **Settings → Appearance**. LazyCall remembers your choice on this device. The [layout guidelines](UI_GUIDELINES.md) cover scrolling and interaction.

### In timeline

Read each suggestion below the question it answers. Use the same input for questions and notes.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-en-dark.png?v=5bb12dacfa08"><img src="screenshots/readme-main-en-light.png?v=8e3506c5888d" alt="Synthetic English order-search transcript and access-check reply" width="960"></picture>

### On the side

The latest reply appears beside the transcript. Select its quote to return to the original line. Questions and notes still share one input.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-en-dark.png?v=364c49ddc067"><img src="screenshots/readme-pinned-en-light.png?v=1740df1441c9" alt="Assistant reply next to its source message" width="960"></picture>

### Classic

The transcript and assistant scroll independently, with a notes field on the left and a question field on the right.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-en-dark.png?v=65dba9a537bd"><img src="screenshots/readme-split-en-light.png?v=542510d12af9" alt="The same conversation in two panes" width="960"></picture>

## Project context

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-en-dark.png?v=49468e7f550b"><img src="screenshots/readme-context-en-light.png?v=d98eb80ded14" alt="Synthetic English project folder and repository overview" width="960"></picture>

## Meeting outcomes

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-en-dark.png?v=cb980a3a1389"><img src="screenshots/readme-results-en-light.png?v=55d4b21486fb" alt="Synthetic English decision, task, and open question" width="960"></picture>

### Choosing agreements after the meeting

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-review-en-dark.png?v=027d3160de19"><img src="screenshots/readme-review-en-light.png?v=a1de5b36550c" alt="Choosing agreements after the meeting" width="960"></picture>

### Task draft for a chat or tracker

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-task-en-dark.png?v=ca6fd2d2e78c"><img src="screenshots/readme-task-en-light.png?v=b5ca94145a66" alt="Task draft for a chat or tracker" width="960"></picture>

## Compact window

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-en-dark.png?v=62123ce52b8c"><img src="screenshots/readme-compact-en-light.png?v=e77c9fe343e6" alt="Synthetic English compact reply" width="404"></picture>

## Assistant and local data

### Text-only API on a local server

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-api-en-dark.png?v=995f5266b365"><img src="screenshots/gallery-api-en-light.png?v=7f541016cda4" alt="Text-only API on a local server" width="960"></picture>

### Storage used by journals and captured frames

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-storage-en-dark.png?v=58cc538f06d6"><img src="screenshots/gallery-storage-en-light.png?v=30a4ce7d2505" alt="Storage used by journals and captured frames" width="960"></picture>

### Optional weekly report with a synthetic example. Nothing is sent.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/gallery-weekly-en-dark.png?v=ba36c21ba4eb"><img src="screenshots/gallery-weekly-en-light.png?v=4e706fefd30d" alt="Optional weekly report with a synthetic example. Nothing is sent." width="960"></picture>

## Onboarding

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-en-dark.png?v=8dcc956a996a"><img src="screenshots/readme-onboarding-en-light.png?v=ea35c61595dc" alt="English onboarding, step three" width="560"></picture>

### Recovery and support

[Speech model settings](screenshots/gallery-speech-en-dark.png?v=e3c466dd990d) and [offline model guide](SPEECH_MODELS.md)

[Check audio sources](screenshots/capture-recovery-en-dark.png?v=db200c1c0b01) | [Recognition delay](screenshots/gallery-delay-en-dark.png?v=5fa1b9289f19) | [After a crash](screenshots/gallery-interrupted-en-dark.png?v=2f5364ebf74c) | [Report preview](screenshots/gallery-diagnostics-en-dark.png?v=34ccb1af9978)

<details>
<summary>Fixture coverage and regeneration</summary>

Run `yarn build` and then `node scripts/build-screenshot-gallery.cjs` to regenerate the full local gallery. Open `release/maintainer-review/full-gallery/index.html` and reload the page if already open. The header shows the refresh time and whether the run covered the whole gallery. The adjacent `index.json` lists each capture and its checksum.

The first four groups compare the same three layouts in Russian and English, in dark and light themes. Open any image at full size. The gallery also covers the following states.

- Meeting preparation, recording, pause, saved meeting, transcript correction and the responsive header.
- Side card while waiting, after an error and in a narrow window. Other views include project reading, sign-in, Codex handoff and update progress.
- Materials, projects, meetings/history, outcomes, all settings tabs, Russian and English, light and dark themes, all onboarding steps, and compact-window states.
</details>
