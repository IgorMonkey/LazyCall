# From a call to the next project meeting

[Русский](JOURNEYS.ru.md) · [Current usage guide](../README.md) · [Privacy](PRIVACY.md)

This walkthrough records the starting point at `f7499b3`, before the clip and region changes. It used the real renderer with synthetic conversations, devices, project data and assistant responses. The findings below describe that build. They are hypotheses for usability testing with people.

**Changes in the working build.** Enter creates a project, the start screen shows one meeting window picker and changing projects clears the window. **New meeting** opens preparation for a new call with outstanding tasks and questions. Recording starts only when you choose **Start meeting**.

The first prepared task and subsequent edits save locally with the meeting. Choose **Meetings → Resume task**. If the source items change, use **Copy draft** to keep a separate copy of your edits. Review the selection and prepare the task again. Confirm **Replace text** only when ready to overwrite your edits. The draft restores selected screenshots, crops, annotated copies and clips. If a file is missing, restore it and retry or choose **Remove unavailable attachments**. You can still copy the text. **Undo edits** restores the previous text in this editing session. If writing fails, retry or export a copy. Escape keeps the editor open when leaving would discard unsaved changes. Deleting the meeting removes its local draft.

## Find a previous discussion

Open the project picker from the header. Select a name to prepare a new call in that project. The current row has a check mark. Use the pencil to rename a project or edit its description. With six or more projects, search by name or description.

The history button on a row opens just those meetings. **No project** has its own history. Back or Escape restores the previous project list and search. Opening a meeting loads its project and materials. To search across projects, open **Meetings** from the main header and select **All projects** when a project is active.

Search stays above the meeting list. Type a phrase to find it in meeting goals, transcripts, notes, results and chat. The highlighted excerpt comes from one matching entry. **Back to search** returns to the same query and position. When you open a linked task, use **Back to project results** to return to the original project overview.

In the meeting, choose **Screenshot** for one frame. Open the adjacent menu for a burst, a silent clip or a rolling buffer. For the entire conversation use **Export meeting**. **Save task** writes the task alone. **Save with attachments** creates a folder for the task and selected files.

## Project results

Open the history icon next to a project and choose **Project results**. During preparation, **All project results** opens the same view. Search confirmed items from all meetings by wording, meeting title, owner or due date. Click a timestamp for the quote, or open the source meeting to jump to the item. The check mark completes a task or closes a question. Use **Include closed** to find and reopen it.

- Use the link icon on a task, choose another project and select a confirmed task. Either task now leads to the other. The small cross removes only the link.
- In **Meetings**, choose **Move meeting**, select a destination and confirm. You can also choose **No project**. If the meeting is open, it closes first. The saved draft keeps its attachments.
- Use the pencil next to a project and choose **Archive project**. Find it under **Archive** to browse meetings or restore the project. Archiving leaves the current workspace open.

### Returning without losing your place

Going back from the draft preserves expanded quotes and your position in the results. **New meeting** opens preparation. **Resume task** opens the saved draft. When you choose **View recording** from the editor, you can resume right above the transcript. In the Codex preview, **Back to task** restores your text selection and scroll position. Under **Settings → Data**, choose **Open meetings** after saving or cancelling any settings changes. In **Assistant**, expand the Codex version to inspect or change the executable. If it is missing, use **Find again** after installation.

## What each person needs to take away

The four examples in the preparation screen let us compare a proposed task with the words behind it. We opened each source at 12:16. A separate project manager scenario continued through export and the next call.

| Role | Useful result | What to check before sharing |
| --- | --- | --- |
| Project manager | A rollout plan with an owner, deadline and risks | The date belongs to the plan. Nobody promised to launch on Thursday. |
| Backend developer | An access test for another team's request | Check both the 404 response and the absence of customer data. |
| Frontend developer | A reproducible search failure | Show the selected filters before the error and after retry. A still of the error alone misses the bug. |
| Systems analyst | A field access matrix by role | Leave any unconfirmed permissions open. Check the original wording before assigning the work. |

## Walkthrough and friction

| Stage | What we saw | Smallest useful improvement |
| --- | --- | --- |
| First launch | Onboarding was skippable. Cancelling an appearance change restored the previous view. **Check audio** required a window. | Explain the disabled audio check beside the window selector. Keep setup optional. |
| New project | Enter in the name field did nothing. Creating the project hid the window selection hint before a source was chosen. | Accept Enter in the name field. Keep the start instruction visible until a window is selected. |
| Existing project | Folder analysis could time out and retry while preserving the previous overview. Changing projects retained the prior meeting window. | Clear the window on project change. Keep the previous overview visible with its status. |
| Live call | A suggestion stayed tied to its source as the conversation advanced. Pause and resume issued both commands in one meeting. A separate run covered source loss and retry. | Display the active capture mode and its end time. On pause or source loss, stop capturing and explain what was kept. |
| Finish | The final transcript line made it into the summary. Reopening history did not generate another one. Selecting all skipped items that needed review. | Keep export available while waiting. Explain why any item was skipped beside that item. |
| Handoff | The task export contained the quote time, owner and deadline. Starting a new meeting after further edits discarded those edits without warning. | Protect unsaved edits first. Leave untouched drafts frictionless. Show the exact attachments before export. |
| Next day | In the same project we expanded yesterday's quote, marked the task complete and reopened it. Reading the whole meeting required another search. | Offer **Open meeting** beside the expanded quote. Start a fresh recording for today's call. |

## When a screen capture helps

The [sample report](SCREENSHOTS.md#meeting-screenshots) comes from an actual Playwright run against synthetic orders. The test requested order **#4812** from a different project. It expected **404** with no data and received **200** with the order. The report establishes the failure. The code still needs investigation.

1. Capture the failed assertion. Crop to the expected and actual responses and mark the unexpected fields. Redact private values on the copy. The original stays in the meeting.
2. To show a sequence, record a silent clip. For intermittent failures enable **Keep the last 10 seconds** in advance. Save the buffered clip before pausing. Pause clears the memory buffer and turns it off.
3. Extract a still from the clip if needed. Review the selected JPEGs and confirm before sending them to Codex for analysis. Keep the video for local playback or a task folder.

The Electron probe used an isolated test window. It covered pausing mid-clip, playback and seeking, reopening, and exporting a WebM and a cropped JPEG locally. We also opened the previous meeting from its quote without a new assistant request and returned to preparation for a new meeting.

## What to verify next

1. Ask a developer to reproduce the cross-project lookup using only the selected evidence. Can they identify the caller's project, expected status and exposed fields?
2. Pause midway, lose the source, then resume. Check the saved media for gaps, unrelated windows and audio. Never include a private interval or silently restart a clip.
3. Ask someone returning to a project to find their unfinished task and start another call. Check whether they can distinguish the local draft from the exported copy.

## Evidence and limits

The [Gmail draft workflow](https://support.google.com/mail/answer/9259768?hl=en) makes unfinished work easy to reopen. [Microsoft's AutoSave guidance](https://support.microsoft.com/en-us/office/collab-files/what-is-autosave?ad=us&rs=en-us&ui=en-us) distinguishes saving work from exporting a copy. LazyCall shows the local save status inside the editor.

In an isolated Electron profile, we edited a task and closed the app immediately. Both fields survived restart. The meeting Markdown contained the meeting note and excluded the private draft. A simulated write failure during close left the editor available for retry. Deleting the meeting removed its draft. The renderer workflow also covered undo.

The renderer checks ran with `node scripts/check-assistant-ui.cjs` and one flag per run — `--onboarding`, `--theme`, `--project-context`, `--workflow-ui`, `--capture-recovery`, `--meeting-search` and `--codex-handoff`. The combined walkthrough supplied a prior-day timestamp and inspected the Markdown passed to the save dialog. The recap completion test in [projects-results](../tests/projects-results.test.cjs) separately reopened a real temporary store. Hardware, external chats and a full day of elapsed time were outside this check.

[Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0076922) distinguishes pause from finish. [Teams](https://support.microsoft.com/en-us/teams/meetings/recap-in-microsoft-teams) exposes separate recaps for recurring meetings. Neither help page showed an update date. [Otter](https://help.otter.ai/hc/en-us/articles/44255228081559-Desktop-Automatic-Screenshots) (October 2026) places captures alongside the conversation. [Nielsen Norman Group](https://www.nngroup.com/articles/3-click-rule/) (2019) offers an older navigation principle that applies here — count repeated decisions and avoidable searches when assessing effort.
