# Data and privacy

[Русский](PRIVACY.ru.md)

LazyCall stores meetings and processes speech on the computer. That does not mean that an online assistant is offline or that all stored data is encrypted.

| Activity | Where data goes |
| --- | --- |
| [Optional Base model](SPEECH_MODELS.md) | Choosing Download contacts Hugging Face and its file hosts. They receive the download request and network address. No meeting content or sign-in credentials are sent. Verification and speech processing run locally. |
| Recovery | A local marker contains only the latest active recording ID. It lets LazyCall check one journal after a crash. Opening the saved portion does not restart capture. Dismissing the reminder keeps the meeting. |
| Support report | Preview builds an in-memory snapshot of app, runtime and OS versions, architecture, component states and bounded recognition counters. Copy writes the displayed JSON to the system clipboard, where clipboard history or sync may apply. LazyCall does not upload it. |
| Pre-call note drafts | Before a meeting session exists, switching projects or opening history keeps each draft in window memory. **No project** has a separate draft. Closing or reloading the window discards these unsaved drafts. Once a note belongs to a session, it follows the normal meeting storage rules. |
| Recording and transcription | Microphone and system audio are processed locally by Whisper; final utterances are stored locally. |
| Selected window or display | With screen context enabled for Codex, LazyCall saves up to 200 JPEGs per meeting. A request can include the latest ordinary screenshot under 30 seconds old. Pausing clears this context. A 10-second burst counts toward the same limit and stays local until you explicitly export it, attach it to a handoff or confirm screenshot analysis. Automatic capture resumes after a burst unless the meeting reaches 200 JPEGs. At that limit LazyCall stops taking screenshots and clears the image used for new questions. Clips have a separate limit. The text API receives no images. |
| Silent clip | **Silent clip** or **Ctrl+Alt+F9** records up to 10 seconds of the selected window or display without sound, independently of Codex screen context. Each meeting can hold ten local WebM files of up to 8 MiB each. Neither the assistant nor the text API receives video. |
| Last 10 seconds | Off by default. When enabled, a rolling buffer keeps up to 10 seconds of silent video in memory. The shortcut saves the available section. Automatic screenshots and bursts are suspended. If screen context is on, a question can still include the last ordinary screenshot until it is 30 seconds old. Pause, source loss or Finish discards unsaved footage and disables buffering. |
| Still frames and annotations | Each saved copy counts toward the 200 JPEG limit. Originals remain in the meeting. Use opaque **Redact** for sensitive data. Blur can leave details legible. |
| Analyze in Codex | After confirmation, the request includes the displayed screenshots or crops, timestamps and a bug report prompt. It excludes video, notes, transcript and project files. The answer stays in meeting chat and can become context for later questions. |
| Task drafts | The first prepared task and edits are saved locally in the meeting folder as `task-draft.json`. This includes title, description, references to selected results and any included note. Only local attachment IDs and crop coordinates are stored with the text. No media is duplicated. A regular meeting export excludes the draft. |
| Codex project overview and questions | Requests can include the transcript, notes, previous answers, project context, documents and excerpts from the selected repository. |
| Meeting search | Searches local journals. Search text stays on this device. The in-memory content cache expires after a minute of inactivity. Drafts and media are excluded. |
| Codex web search | **Web search** allows a lookup for one typed question. The provider’s policy applies. Ordinary sends keep web search off. |
| Text API | A manual request sends the question and relevant text from the current transcript to the selected server. A summary can include the whole transcript up to the request limit. No automatic requests, notes, prior chats, project files, screen frames or search tools. |
| [Weekly report](WEEKLY_REPORT.md) in the installed app | Off by default. Local preview only. No destination, uploads or delivery history. |
| Reviewed task | Copy the title alone or the reviewed title and description. **Save task** writes that same task to the file you choose. The suggested title can include the project name and the first line of the meeting goal. Notes require explicit selection. Opening the preview leaves the clipboard unchanged. |
| Task attachments | The task folder contains `task.md` and up to ten explicitly selected files. For a cropped screenshot only the crop is exported. The original stays in the meeting. Cropping does not redact other attachments, clips or images previously shared with the assistant. Clips can be saved locally only. Remove them to open a draft in Codex. Check for private details before sharing. Local export creates a new folder at your chosen destination. Opening a Codex draft creates one under `%APPDATA%\CallMe\handoffs`. Its path includes part of the title and appears in the desktop link with a fixed instruction. Deleting a meeting leaves these copies in place. Delete them separately. Clipboard text, meeting Markdown and the full meeting handoff omit attachments. |
| Audio check | Start explicitly after selecting the window. Video stops immediately. Both audio meters run locally for up to ten seconds without saving frames, audio, transcripts or a meeting. Nothing goes to the assistant. |
| Folder checks | Local folder identity, Git HEAD and fingerprints of inspected files help detect changes. Pause code to exclude the folder, its overview and folder copies from new meeting requests and handoffs. Separately attached documents and previously sent content remain. MCP has its own access setting. |
| Export and full handoff | The Markdown export includes the transcript, notes, results and chat. The Codex folder also contains selected project materials regardless of the task selection. Its path includes the title. For an existing chat, LazyCall copies the prompt with that path to the clipboard. |
| Linked chat and plugin | Linking saves a thread ID for the project in local storage. Choose **Unlink chat** to remove it. LazyCall does not read chat history. Plugin access to read all saved meetings and projects requires separate permission. Grant it again after upgrading from 0.6.0 if needed. |
| Installation and updates | Program files are downloaded from release and supplier sources; meeting text is not required for this. |

User data lives in the legacy compatibility folder `%APPDATA%\CallMe`, including meetings, notes, selected frames, and a separate assistant-authentication profile. The folder name is retained so existing data remains available after the rename; uninstalling the app keeps it. Do not publish it or attach it wholesale to a bug report. Meeting storage does not have built-in encryption; rely on device and Windows-account protection.

Codex accesses a connected project folder through bounded read tools. Sensitive and generated names, binary files, and link escapes are excluded, but this cannot guarantee that an allowed text file has no confidential material. Connect only material you are allowed to send to the selected provider. These tools do not modify source code.

Each AI service has its own limits and policies for request processing and retention. LazyCall cannot promise that a service does not retain or train on data. Transcription, notes, and history remain available without an online assistant.

Use synthetic data in public screenshots and tests. Report suspected leaks through [SECURITY.md](../SECURITY.md).

## Projects and task links

Archiving hides a project from the active list. It keeps the files, meetings and existing access settings. Moving a meeting changes which project can use its confirmed results as context. The transcript, notes, messages, captures and draft stay with the meeting. Project folders and connected chats stay with their projects. Previously exported copies do not change.

Task links store identifiers in a local meeting journal. The overview resolves the other task's text locally. Linking alone never adds its content to prompts or exports. Removing a link, moving a meeting or deleting an endpoint stops the connection. Historical identifiers can remain in the surviving journal.

## Text API credentials

In **Settings → Assistant**, check the complete destination and separate API charges before saving. Saving checks local configuration only. A server running on this computer may forward data elsewhere. Use only a server you trust. Remote endpoints require HTTPS and their own key. Enter it in **API key**. Keep it out of the URL and meeting content.

The base URL and model ID are ordinary settings. LazyCall protects each key separately using Windows encryption bound to the current Windows account. It checks the provider and address, including port and path, before using that key. Other processes under your account may still be able to access it. See [credential handling](PROVIDER_CONTRACT.md#windows-credentials).

Select the original address, choose **Remove key** and confirm **Remove now**. This takes effect immediately, even if you cancel the settings dialog. It cancels active use and deletes the local key. Revoke the key separately at the service. Switching assistants or deleting a meeting does not remove a key.

## Optional weekly report

**Settings → Data** shows a JSON sample before you opt in. Saving starts tracking from that point in the current week without scanning history. Five flags record launch, saving a meeting, saving a second meeting, reviewing results and copying or exporting a reviewed task. Only the Monday date and flags appear in the report. Local hashes match actions to meetings within the week.

Deleting one meeting leaves this weekly record unchanged. To erase it, clear the checkbox and save. No data goes to a receiver, the updater or diagnostics. See [weekly report scope and retention](WEEKLY_REPORT.md).

## Deleting a saved meeting

**Settings → Data** shows the file sizes of local meeting journals, task drafts, screenshots and clips. Refresh to recalculate. A warning means the total excludes folders LazyCall could not check.

In **Meetings**, choose **Delete** beside one entry. Check the title, project and date before choosing **Delete permanently**. Finish recording and wait for pending requests and saves. To remove the open meeting, first choose **New meeting** or open another entry.

Deletion removes that meeting’s journal (transcript, notes, messages and results) and its draft, screenshots and clips from `sessions`. The project recap and future assistant requests no longer draw evidence from that journal. Other journals keep their own entries, including any text copied into them. Exports, handoff folders, backups, previously sent data, project files, models and accounts are separate. Uninstalling still preserves app data.

LazyCall refuses unexpected files and links. If deletion stops partway, check **Settings → Data → Open folder**. The journal is removed after the frames, so you can retry if the meeting is still listed.
