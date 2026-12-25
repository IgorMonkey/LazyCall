# Interface layout

[Русский](UI_GUIDELINES.ru.md)

LazyCall uses a graphite palette with a coral action accent. Russian and English
use the same layout, typography and control sizes; translated content can wrap.

## Keep the path to a result short

For every change, walk from launch to a useful outcome and back to the next
meeting. Count repeated choices, waits and lost work as well as clicks. Avoid
a fixed click budget. Compare the same task on a fresh and a returning project.

- Let people start with a meeting window. Keep project setup, files and sign-in
  optional for local transcription. Never start capturing automatically.
- Keep the selected project visible. History, settings and more use the same
  icon buttons at every width, with accessible names and hover and keyboard hints.
- During a call, keep the current speaker, notes and the next action reachable
  without interrupting reading. Keep the compact window usable on its own.
- After Finish, open the [review](../README.md#meeting-review-in-source-builds).
  Let people confirm a fact in place, choose what to include and check the
  draft before copying. Keep the direct route from history to either view.
- Check empty input, disconnected assistants, retry, keyboard return and
  switching projects. A shortcut must never cross meeting or project boundaries.

This applies [NN/g's 2019 navigation analysis](https://www.nngroup.com/articles/3-click-rule/)
to repeated steps, [Windows contextual commands](https://learn.microsoft.com/en-us/windows/uwp/design/controls-and-patterns/collection-commanding)
to row actions and [Teams recap](https://support.microsoft.com/en-us/teams/meetings/recap-in-microsoft-teams)
to checking a source next to a follow-up.

## Layout

- Related controls stay together. Use 8px within a small group, 16px between
  related groups and 24px for regular dialog content insets. Compact layouts use
  smaller insets without changing the reading order.
- The main panes share grid rows for their headings, histories, field labels,
  text areas and actions. Each history scrolls independently. A longer answer,
  follow button or reconnection notice must not move the input controls.
- Dialog titles and footer actions stay visible while body content scrolls.
  Avoid nesting dialogs or adding a modal for a passive status update.
- Preserve visible keyboard focus, meaningful labels and native text selection.
  Use synthetic content when producing public screenshots.

These are project decisions informed by [Fluent layout guidance](https://fluent2.microsoft.design/layout),
[Fluent dialog behavior](https://fluent2.microsoft.design/components/web/react/core/dialog/usage),
and NN/g on [proximity](https://www.nngroup.com/articles/gestalt-proximity/)
and [visual consistency](https://www.nngroup.com/articles/why-does-design-look-good/).
They are not a claim of formal compliance or a substitute for user testing.

Run `node scripts/check-assistant-ui.cjs --spacing` for control and paired-pane
geometry, `--workspace-review` for responsive screenshots and state checks, and
`--transcript-follow` for independent scrolling behavior. The screenshot gallery
also covers settings, materials, projects, outcomes, onboarding and the compact window.
