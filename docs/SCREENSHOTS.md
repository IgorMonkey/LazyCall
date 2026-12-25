# LazyCall screenshot gallery

[Русский](SCREENSHOTS.ru.md)

These screenshots from a source build show a fictional team's follow-up meeting about order search. Each image matches your light or dark theme. All data is synthetic.

## Returning to a project

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-recap-en-dark.png?v=db3b277556d6"><img src="screenshots/readme-recap-en-light.png?v=89287db37818" alt="Previous project results with the source quote expanded" width="960"></picture>

## Compare assistant layouts

Choose a layout from the meeting header or under **Settings → Appearance**. LazyCall remembers your choice on this device. The [layout guidelines](UI_GUIDELINES.md) cover scrolling and interaction.

### In timeline

Read each suggestion below the question it answers. Use the same input for questions and notes.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-main-en-dark.png?v=4edb37f04071"><img src="screenshots/readme-main-en-light.png?v=bb5ef89a5263" alt="Synthetic English order-search transcript and access-check reply" width="960"></picture>

### On the side

The latest reply appears beside the transcript. Select its quote to return to the original line. Questions and notes still share one input.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-pinned-en-dark.png?v=6c9753ca3bc1"><img src="screenshots/readme-pinned-en-light.png?v=26651693bd41" alt="Assistant reply next to its source message" width="960"></picture>

### Classic

The transcript and assistant scroll independently, with a notes field on the left and a question field on the right.

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-split-en-dark.png?v=a20aa1b7eb12"><img src="screenshots/readme-split-en-light.png?v=f6630875fc64" alt="The same conversation in two panes" width="960"></picture>

## Project context

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-context-en-dark.png?v=f693a08c1ced"><img src="screenshots/readme-context-en-light.png?v=8c50ce4c81e8" alt="Synthetic English project folder and repository overview" width="960"></picture>

## Meeting outcomes

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-results-en-dark.png?v=1d03542f6e11"><img src="screenshots/readme-results-en-light.png?v=f34e53ad3516" alt="Synthetic English decision, task, and open question" width="960"></picture>

### Choosing agreements after the meeting

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-review-en-dark.png?v=027d3160de19"><img src="screenshots/readme-review-en-light.png?v=a1de5b36550c" alt="Choosing agreements after the meeting" width="960"></picture>

### Task draft for a chat or tracker

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-task-en-dark.png?v=ca6fd2d2e78c"><img src="screenshots/readme-task-en-light.png?v=b5ca94145a66" alt="Task draft for a chat or tracker" width="960"></picture>

## Compact window

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-compact-en-dark.png?v=62123ce52b8c"><img src="screenshots/readme-compact-en-light.png?v=e77c9fe343e6" alt="Synthetic English compact reply" width="404"></picture>

## Onboarding

<picture><source media="(prefers-color-scheme: dark)" srcset="screenshots/readme-onboarding-en-dark.png?v=1c693ac0cc51"><img src="screenshots/readme-onboarding-en-light.png?v=ad8a9639be58" alt="English onboarding, step three" width="560"></picture>

<details>
<summary>Fixture coverage and regeneration</summary>

Run `yarn build` and then `node scripts/build-screenshot-gallery.cjs` to regenerate the full local gallery. Open `release/maintainer-review/full-gallery/index.html` and reload the page if already open. The header shows the refresh time and whether the run covered the whole gallery. The adjacent `index.json` lists each capture and its checksum.

The first four groups compare the same three layouts in Russian and English, in dark and light themes. Open any image at full size. The gallery also covers the following states.

- Meeting preparation, recording, pause, saved meeting, transcript correction and the responsive header.
- Side card while waiting, after an error and in a narrow window. Other views include project reading, sign-in, Codex handoff and update progress.
- Materials, projects, meetings/history, outcomes, all settings tabs, Russian and English, light and dark themes, all onboarding steps, and compact-window states.
</details>
