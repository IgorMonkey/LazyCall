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
- After Finish, open the [review](../README.md#meeting-review).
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
- Use the bundled Manrope for reading and actions. Reserve Caveat for the
  project selector in the header. Truncate long names visually and preserve
  the full accessible name. Check Cyrillic and Latin at the same widths.
- Use `Icon` from the shared controls. Draw on the 24 × 24 grid and inherit
  the control color. Keep functional icons upright with rounded corners.
  [Center them next to the label](https://www.carbondesignsystem.com/building-blocks/foundations/icons/guidelines).
  Give icon-only buttons a localized name. In the header,
  show the same label on hover and keyboard focus without moving the layout.
- Keep Pause, Resume and Finish next to the timer, as in the
  [Zoom recording controls](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0076922).
  Give both buttons equal width, including when Pause changes to Continue. Only the stop icon
  uses the warning color because Finish saves the meeting.
- Show the two [audio levels](https://obsproject.com/kb/Audio-Mixer-Guide) independently.
  Stroke height and count reflect the measured signal. Silence and pause use stationary dots.
  Use the same meter in the [pre-call check](https://support.google.com/meet/answer/10409699?hl=en).
- In meeting materials, keep the goal, folder access, retention and audio scope visible.
  [Disclose details](https://www.nngroup.com/articles/progressive-disclosure/) when needed.
  Expand the screen preview by default during capture and pause.
- While recording, emphasize Suggest an answer until the user types a question.
  Then emphasize Send and keep the suggestion available as a secondary action.
  Keep cancellation neutral in both windows.
- Use [motion](https://fluent2.microsoft.design/motion/) to signal a change.
  While recording, pulse the halo around the steady timer dot every two seconds.
  Pause and stop remove the halo. Keep the outlines on Pause and Finish subtle
  until hover or keyboard focus. Enabled action and icon buttons compress to
  98% while held without moving adjacent controls. Show the assistant's current step
  once per window, with two quiet pulses on entry. Keep the text visible
  after the pulses stop. Keep saved status and results in place. New lines and
  first answer text settle by 3px. Reveal the quote and task preview once per
  opening, keeping the surrounding layout stable.
  [Reduced motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions)
  keeps these transitions static. Never restart an effect for each token.
- In timeline view, [group related content](https://www.nngroup.com/articles/gestalt-proximity/)
  by placing suggestions under the source question. Use an accessible
  [disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) for each answer.
  Keep follow-up questions separate from notes. Like [Teams meeting assistance](https://support.microsoft.com/en-us/teams/platform/frequently-asked-questions-about-copilot-in-microsoft-teams),
  support questions during a call. Keep drafts and recording state when switching views.
- Keep layout choice in the workspace and in Appearance, as in the
  [Teams layout options](https://support.microsoft.com/en-us/teams/teams-channels/explore-the-new-chat-and-channels-experience-in-microsoft-teams).
  Apply [Windows settings guidance](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)
  by previewing the layout immediately. Only Save commits the preview in the dialog.
  Cancel, Escape and Close restore the previous layout, following the
  [user control heuristic](https://www.nngroup.com/articles/user-control-and-freedom/) (2020).
  Keep notes and questions intact. Load the model list only when the connected assistant tab opens.
- In all three layouts, keep transcript text on one reading edge. The speaker label, tint and tail
  direction distinguish voices even when text spans several lines. This applies
  [visual similarity](https://www.nngroup.com/articles/gestalt-similarity/) to
  the labels and preserves [conversation density](https://support.microsoft.com/en-us/teams/chat/change-the-spacing-of-your-chat-messages-in-microsoft-teams).
  Show [contextual actions](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/menus-and-context-menus)
  above the speaker bubble in a named group. Keep the line readable and avoid reflow.
  Use [spacing and proximity](https://fluent2.microsoft.design/layout) to group settings.
  Keep field boundaries and keyboard focus visible. Escape returns focus to the bubble. Moving focus outside the group closes it. Keep the hover animation
  brief and [respect reduced motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html).
  Group content with whitespace, headings and a quiet change of surface. Omit
  decorative rules around headers, footers, replies, rows and panes across both
  windows. Keep input boundaries, keyboard focus and status indicators.
- Follow the [Slack Enter preference](https://slack.com/help/articles/115005523006-Set-your-Enter-key-preference-Set-your-Enter-key-preference).
  Keep question and note modes together. Place the shortcut next to the available action.
  After recording, group the saved state and duration with the review heading.
- Like [meeting preparation in Outlook](https://support.microsoft.com/en-us/outlook/prepare-for-your-meeting-with-copilot?preview=true),
  surface previous context before a repeat call. LazyCall shows items the user confirmed
  and lets them inspect the original quote in place.
- In Split view the panes share grid rows for their headings, histories, field labels,
  text areas and actions. Each history scrolls independently. A longer answer,
  follow button or reconnection notice must not move the input controls.
- Dialog titles and footer actions stay visible while body content scrolls.
  Avoid nesting dialogs or adding a modal for a passive status update.
- Preserve visible keyboard focus, meaningful labels and native text selection.
  Use synthetic content when producing public screenshots.

During capture, keep the selected window, levels, timer and recording controls in
one row when space allows. On narrow screens the levels sit below the window name.
Reveal the speaker action on hover or keyboard focus. Use the same names in
[meeting controls](https://support.microsoft.com/en-us/teams/meetings/customize-your-meeting-view-in-microsoft-teams)
and Appearance. Show the [selected value](https://fluent2.microsoft.design/components/web/react/core/dropdown/usage)
when space allows. Inline replies and Reply sidebar share one composer. When a new
answer starts, return the previous answer to its source. Preserve the active
draft and keyboard focus. On narrow screens the card sits above the composer.
Choosing a layout never requests a suggestion. Show the search scope when retrying
a web request. Split view keeps separate notes and questions.

In Appearance, show the three layouts as labeled, static previews. Use the
accent for the answer and show one or two input fields. Reserve
[loading placeholders](https://fluent2.microsoft.design/components/web/react/core/skeleton/usage)
for the actual wait. In the side card, highlight the source on hover and
keyboard focus. Keep ordinary replies free of extra headings. Preserve
progress, project context, research, draft and error labels.

Use a soft scrolling edge under transcript controls, following the [Apple materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials)
and [Windows acrylic guidance](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic).
Keep the last line clear of the fade. Use opaque surfaces for increased contrast
or reduced transparency. Disable motion for reduced motion preferences.

## Preparation and review

- Like [Meet](https://support.google.com/meet/answer/10409699?hl=en) and [Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0062765), let people check devices before joining. In LazyCall the second meter measures Windows loopback. Keep the check optional and offer a retry after changing routes.
- Preserve the original quote while reviewing a past task. Completion and reopening change the source journal. A stale folder should explain what changed and offer a way to continue, following [Fluent message guidance](https://fluent2.microsoft.design/components/web/react/core/messagebar/usage).
- Compare first and repeat recap rendering with ten synthetic meetings, 30 lines and three items each. The local Edge fixture with real storage and a renderer bridge took 21–33 ms on first render and about 6 ms on repeat (median of five). This measures the recap only. It excludes app launch and does not simulate an empty disk cache.
- A draft link gives no verified conversation ID. Offer manual title copy. Use [thread naming](https://learn.chatgpt.com/docs/app-server) only for an explicitly created, identified conversation.

## Interaction

### Component owners and states

| Family | Shared behavior | Screen responsibility |
| --- | --- | --- |
| Actions and links | `ui.tsx` Button, IconButton and Icon own sizes, label alignment, disabled and busy states. Use primary for the next step, secondary for alternatives, quiet for navigation, text for inline actions and stop for destructive confirmation. | Give icon actions a name and a tooltip. Explain the scope of deletion and restore focus on cancel. Keep external links explicit. |
| Forms and navigation | Field, Input, TextArea, Checkbox, Select and Disclosure own labels and controls. Select handles typeahead, Escape, Tab and trigger focus. Disclosure exposes expansion. | Settings owns tabs and unsaved changes. Provider, model and task destination are independent. Long URLs wrap. The key field clears on address change. |
| Dialogs, lists and feedback | Native modal focus, shared heading and footer classes, status or alert, Progress and the signal meter preserve keyboard behavior and announce changes. | Meetings owns selection, confirmation and retry. The main and compact windows own their empty, waiting and error text. Keep existing data visible during refresh. Onboarding owns step order. |
| Visual feedback | Theme and interaction CSS own colors, type, spacing, control height, icon placement, radius, one focus indicator and reduced motion. Hover is transient. Pressed feedback ends on release. Selection and expansion remain visible without hover. | Layout previews, transcript bubbles, the pinned quote and storage placeholders reflect their actual content. Avoid adding another button or input style for a single screen. |

For data controls, [Windows settings guidance](https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings)
informs grouping by task. [VS Code model configuration](https://code.visualstudio.com/docs/agent-customization/language-models)
and [Continue's provider settings](https://docs.continue.dev/customize/model-providers/top-level/openai)
inform the separate endpoint and model fields. The destination and billing warning stay visible before saving.
The [NN/g confirmation guidance](https://www.nngroup.com/articles/confirmation-dialog/) remains useful for irreversible deletion.
Reserve confirmation for actions with consequences. Inspect the JSON through a disclosure without consenting first.
Check the Data, Assistant and Appearance tabs at 125% zoom with forced colors and reduced motion, including Escape and focus return.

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
  Only an explicit return scrolls over 200 ms, following the [Windows motion guidance](https://learn.microsoft.com/windows/apps/develop/motion/motion-in-practice).
  Wheel, touch, pointer and scrolling keys interrupt the movement. New speech
  and reduced motion use instant positioning. Leave earlier text in place while the user reads it.
- Use the shared motion tokens for control feedback (100 ms), surfaces (160 ms)
  and onboarding steps (200 ms). Avoid moving buttons and replaying transitions
  on incoming text, errors or list updates. In both windows, fade in live
  utterances and the first words after a pending reply once (160 ms, 68–100%
  opacity). Keep layout, reading position and history stable. Skip the fade
  with [reduced motion](https://www.w3.org/WAI/WCAG22/Techniques/css/C39.html)
  or forced colors.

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

## Screenshots and shared content

[Otter's desktop workflow](https://help.otter.ai/hc/en-us/articles/44255228081559-Desktop-Automatic-Screenshots) places images near speech. [Teams recap](https://support.microsoft.com/en-us/teams/meetings/recap-in-microsoft-teams) uses time markers for shared content. In LazyCall a marker opens the saved images for the selected window or display. It does not imply that another participant started sharing. Keep one marker per burst, show both timestamps and leave the quote empty when speech is more than five seconds away.

Apply the older [progressive disclosure principle](https://www.nngroup.com/articles/progressive-disclosure/) to the long transcript. Keep capture and stop within reach. Show the filmstrip, limits and attachment controls on demand. A missing file must leave the existing selection intact. Check arrow keys, Escape, retry, and returning to the draft at narrow widths.

## Reviewing a saved meeting

Keep the summary, source messages and editor in one place. [Teams recap](https://support.microsoft.com/en-us/teams/meetings/recap-in-microsoft-teams) groups the meeting record with follow-up work. [Otter export](https://help.otter.ai/hc/en-us/articles/39503855767191-Export-Summary) and [summary regeneration](https://help.otter.ai/hc/en-us/articles/25846455610263-Regenerate-the-summary) serve different needs. In LazyCall, export saves the full meeting locally. Regeneration requests another assistant pass over the transcript.

Use [batch selection](https://carbondesignsystem.com/components/data-table/usage/) for long lists. Only explicit confirmation changes project memory. Keep corrected sources out of bulk selection and show notes separately. While the assistant works, keep existing results readable and show placeholders only on the first pass.

Use the [documented Codex links](https://learn.chatgpt.com/docs/reference/commands?shortcut-platform=windows&surface=web#local-plugin). An existing chat requires its local thread ID. Opening a plugin page does not confirm installation. Always offer a path without a plugin.
