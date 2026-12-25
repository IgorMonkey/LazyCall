# Interface layout

[Русский](UI_GUIDELINES.ru.md)

LazyCall uses a graphite palette with a coral action accent. Russian and English
use the same layout, typography and control sizes; translated content can wrap.

- Related controls stay together. Use 8px within a small group, 16px between
  related groups and 24px for regular dialog content insets. Compact layouts use
  smaller insets without changing the reading order.
- Use the bundled Manrope for reading and actions. Reserve Caveat for the
  project selector in the header. Truncate long names visually and preserve
  the full accessible name. Check Cyrillic and Latin at the same widths.
- Use `Icon` from the shared controls. Draw on the 24 × 24 grid and inherit
  the control color. Give icon-only buttons a localized name. In the header,
  show the same label on hover and keyboard focus without moving the layout.
- Keep Pause, Resume and Finish next to the timer, as in the
  [Zoom recording controls](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0076922).
  Switching between Pause and Resume keeps the same width. Only the stop icon
  uses the warning color because Finish saves the meeting.
- While recording, emphasize Suggest an answer until the user types a question.
  Then emphasize Send and keep the suggestion available as a secondary action.
  Keep cancellation neutral in both windows.
- Use [motion](https://fluent2.microsoft.design/motion/) to signal a change.
  Pulse the timer once on start or resume. Show the assistant's current step
  once per window, with two quiet pulses on entry. Keep the text visible
  after the pulses stop. Fade in saved status and results without moving text.
  [Reduced motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions)
  keeps these transitions static. Never animate every transcript line or token.
- The main panes share grid rows for their headings, histories, field labels,
  text areas and actions. Each history scrolls independently. A longer answer,
  follow button or reconnection notice must not move the input controls.
- Dialog titles and footer actions stay visible while body content scrolls.
  Avoid nesting dialogs or adding a modal for a passive status update.
- Preserve visible keyboard focus, meaningful labels and native text selection.
  Use synthetic content when producing public screenshots.

## Interaction

- Use the controls in [ui.tsx](../src/renderer/ui.tsx) in both windows. Keep
  spacing and placement in the screen, and visual states in shared styles.
  Use the primary button for the next step, secondary for a visible alternative,
  quiet for navigation, text for an inline action and stop for interruption.
  Give icon buttons a translated accessible name. Avoid text arrows and glyphs.
- Use `Select` for mutually exclusive values, `Checkbox` for independent
  choices and `Disclosure` for content that expands in place. Use `Progress`
  when the completion percentage is known. Keep text readable while loading.
- Align labels above fields. Controls use 40 px height, 36 px for compact
  actions, 12 px horizontal padding and an 8 px gap. Use regular weight for
  values and bold for actions. Differentiate hover, selection and pressed states
  without changing geometry. Disabled actions must not respond to hover.
- Keep focus on the trigger when a dialog closes. Pointer dismissal should leave
  no ring on buttons. Keyboard navigation must immediately show focus, including
  in menus and compact mode. Keep native forced-colour support.
- Draw one focus outline over the existing border. Use the same rule for fields,
  buttons and checkboxes. Clicking into a text field changes its border color.
  Multiline fields scroll internally and have no browser resize grip.
- Use `FollowLatest` with a translated label. Keep the reading area stable
  when the button appears. Leave space beside the text or use the compact header.
- Use the shared motion tokens for control feedback (100 ms), surfaces (160 ms)
  and onboarding steps (200 ms). Avoid moving buttons and replaying transitions
  on incoming text, errors or list updates. Respect reduced motion.

See [WCAG focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)
and [Windows motion timing](https://learn.microsoft.com/en-us/windows/apps/design/motion/timing-and-easing).

These are project decisions informed by [Fluent layout guidance](https://fluent2.microsoft.design/layout),
[Fluent dialog behavior](https://fluent2.microsoft.design/components/web/react/core/dialog/usage),
and NN/g on [proximity](https://www.nngroup.com/articles/gestalt-proximity/)
and [visual consistency](https://www.nngroup.com/articles/why-does-design-look-good/).
They are not a claim of formal compliance or a substitute for user testing.

Run `node scripts/check-assistant-ui.cjs --spacing` for control and paired-pane
geometry, `--workspace-review` for responsive screenshots and state checks, and
`--transcript-follow` for independent scrolling behavior. The screenshot gallery
also covers settings, materials, projects, outcomes, onboarding and the compact window.
