# LazyCall

[![CI](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml/badge.svg)](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/IgorMonkey/LazyCall?label=license)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078D6)
![Release](https://img.shields.io/badge/release-0.4.0-ff897a)

[**Download for Windows**](https://github.com/IgorMonkey/LazyCall/releases/latest)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-main-en-dark.png?v=e455d23aa739">
  <img src="docs/screenshots/readme-main-en-light.png?v=8f307bd48249" alt="Synthetic English demo: transcript and an access-check reply draft" width="960">
</picture>

**What did we agree on, and who takes the next step?**

LazyCall is a Windows assistant for technical meetings. It transcribes the conversation locally and links decisions, tasks and open questions to the words that prompted them.

Discuss a new feature before you have any code, or bring a repository written by your team with any tools. You can take notes, review decisions and export Markdown without signing in. Connect an assistant if you want suggested answers grounded in the conversation and the materials you choose.

The screenshots show the [current source build](#meeting-timeline-in-source-builds). The Windows download is **0.4.0** and uses the original two-pane layout.

[Русский](README.ru.md) · [Download](https://github.com/IgorMonkey/LazyCall/releases/latest) · [Screenshots](docs/SCREENSHOTS.md) · [Contributing](CONTRIBUTING.md) · [Privacy](docs/PRIVACY.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Roadmap](docs/ROADMAP.md)

> **Experimental early release for Windows x64.** Expect bugs, delays, and suggestions that miss the point. Try it, report reproducible problems, and send PRs — contributions are welcome.

## Download `0.4.0`

Download assets from the [GitHub release](https://github.com/IgorMonkey/LazyCall/releases/tag/v0.4.0):

- [`LazyCall-Web-Setup-0.4.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.4.0/LazyCall-Web-Setup-0.4.0.exe) — about 820 KiB; downloads about 919 MiB during installation.
- [`LazyCall-Setup-0.4.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.4.0/LazyCall-Setup-0.4.0.exe) — about 920 MiB; includes the offline payload.
- [`SHA256SUMS.txt`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.4.0/SHA256SUMS.txt) — verify the file you download.

The installers are unsigned early-release builds. Windows may show a warning. Local installer checks covered install, corrupted-download retry, and uninstall. The published 0.3.6 → 0.3.7 update was verified through the in-app GitHub updater on one Windows installation, preserving synthetic projects, meeting data, and settings. Review the checksums and use this release only for testing.

## What it does

- Transcribes microphone and system audio locally with Whisper on CPU or NVIDIA CUDA.
- With a connected assistant, drafts replies to a participant’s question and answers follow-ups.
- Lets you add a meeting goal, documents or a repository folder.
- Keeps editable transcripts, notes, history, and evidence-linked outcomes.
- Searches saved meetings by title or project name within the selected project or across all projects.
- Includes a compact always-on-top window, shortcuts, and light and dark themes.

Recording and transcription do not need a project folder or an AI provider. AI replies can be wrong; check technical claims and decisions before using them. Response time depends on the model, the computer, and whether code needs to be read.

## A first call

1. Select your microphone and the meeting window. System audio can include other applications using the same output device.
2. Optionally add a goal or requirements under **Screen & files**. For a code review, you can also connect a folder for limited read-only access. If you want reply drafts, connect the [assistant](#ai-providers) in **Settings → Assistant**.
3. Click **Start meeting** and take notes. With an assistant connected, choose **Suggest an answer** or type a question. Check the answer against the conversation and your files.
4. After **Finish**, open **Meeting results**. Choose **Add item manually** to capture an agreement without an assistant, or check any suggested items against the transcript.
5. To share the meeting, choose **More → Export** and review the Markdown before passing it on. To share just a task, see [meeting review in source builds](#meeting-review-in-source-builds).

The **More** menu contains **Mini window**, **Export**, and **How it works**. `Ctrl+Alt+Space` shows or hides the compact window. `Ctrl+Alt+Enter` asks for a reply during recording. `Enter` sends a question and `Shift+Enter` inserts a line; this can be changed in Settings. Another application can reserve a system shortcut, and LazyCall shows that status.

## AI providers

**The 0.4.0 download uses Codex.** LazyCall finds a native installed Codex CLI and lets you connect it through the interface. If it is not found, you can open the official setup guide or choose `codex.exe`. Its profile is isolated, so signing in may be required separately from other Codex clients.

**Source builds** also offer a text API in **Settings → Assistant**. Enter the base URL including the service path, such as `http://127.0.0.1:8080/v1`, and the exact model ID. LazyCall adds `/chat/completions`. Remote services require HTTPS and a separate API key. Check the destination and API charges before saving. Only the streaming protocol has been tested with a synthetic local server. See [compatibility and key storage](docs/PROVIDER_CONTRACT.md) before trying a service.

The API receives manual requests and text from the current transcript. It has no access to notes, previous chats, files, screen frames or web search. LazyCall never switches providers automatically. You can [copy a reviewed task](#meeting-review-in-source-builds) to any chat or tracker regardless of the model. Opening a draft directly is available for Codex.

## Data and privacy

Transcription runs on the computer. LazyCall keeps meetings, notes, selected-window frames and settings in `%APPDATA%\CallMe` so existing data remains available. Uninstalling preserves this folder. Codex requests can include meeting excerpts, materials, code and, when enabled, a frame from the selected window. Read the [privacy notes and data flows](docs/PRIVACY.md) before using it with sensitive work.

In **source builds**, **Settings → Data** shows the space used by journals and frames. To delete a saved meeting, switch away from it, open **Meetings** and choose **Delete**. Check the title, project and date before choosing **Delete permanently**. Its local journal and frames are removed. Exports, backups and previously sent data remain.

In an app packaged from source, **Settings → Data** also offers a [weekly report](docs/WEEKLY_REPORT.md). It is off by default. You can preview the JSON locally. Nothing is sent. Turning it off and saving clears the report.

Record calls only with the consent required for the participants and jurisdiction. Never put real recordings, transcript excerpts, screenshots, tokens, or private-source excerpts in a public issue.

## Build from source

Development requires **Windows x64**, **Node.js 24 LTS**, Corepack, and Yarn **4.13.0**.

```powershell
corepack enable
yarn --version
yarn install --immutable
yarn build
yarn test
```

`yarn setup` downloads pinned development runtimes and a speech model. App packaging, the online installer, and validation are described in [the build guide](docs/BUILD.md).

### Meeting timeline in source builds

New profiles open the timeline. Use **Assistant layout** in the meeting header to
choose where replies appear. LazyCall remembers your choice on this computer.
Switching keeps the recording, unfinished question and notes. You can also preview
the layouts in **Settings → Appearance**. **Save** keeps your choice. **Cancel**
or Escape restores the previous layout.

- **In timeline** places suggested answers below the original questions. Choose
  **Show on the side** on an answer to move it beside the transcript.
- **On the side** shows the latest reply beside the transcript. New replies
  update the card automatically and earlier replies stay in the timeline.
  Changing the layout sends no request. Click a quote to find the original line.
- **Classic** keeps the transcript and assistant history in two panes with
  separate fields for notes and questions. The other layouts share one field.

You can start without a project. Try **Example without recording** or set a goal.
After selecting a meeting window, **Check audio** tests the microphone and system
output separately for ten seconds. It keeps no recording.

For a repeat call, select the project. Check timestamps for the original quotes.
Mark tasks complete or close questions separately from confirming an agreement.
You can reopen them later. If a folder moved or its files changed, check the
materials or continue without code.

In **Question**, Enter sends what you typed. During a call, Enter in an empty
field asks for a reply to the latest participant line. Shift+Enter adds a line.
If Enter-to-send is off, use Ctrl+Enter. In the shared field, choose **Note** to
write without sending a question. **Question** restores your unfinished question.
Notes may be included as context when you ask Codex.

In any layout, click a speaker bubble during a call or pause to draft a decision,
task or open question. Click a marked bubble to review the item.

### Meeting review in source builds

After **Finish**, click a timestamp to check the source inline. Confirm a draft
only if it matches the conversation. Select the items to include, choose
**Prepare task** and edit the title and description. The suggested title uses the
project, the first line of the meeting goal and the date when available.
**Copy title**, **Copy task** and **Save Markdown** work without signing in.
The file contains the title as a heading and the reviewed description.
For matching titles on the same day, the suggestion adds the time.
**Open in Codex** offers a draft in a separate folder containing only `task.md`.
Review it before sending. A chat app can choose its own name.
The separate **More → Export** action can include the entire meeting.

Without an assistant you can use **Edit results** or write a task manually.
If you only have notes, opt in to include them, then choose **Create from notes**. In **Meetings**, use
**Review** to reopen saved results or click the title for the transcript.
Selecting the current project again keeps your draft. Opening another meeting,
switching projects or starting a new meeting clears it. For an existing Codex
chat, **Review task** returns to this same selection and draft. Choose
**Full meeting materials** only when you want to share the broader context.

[See a sample review](docs/screenshots/meeting-review-en.png?v=d97454885527) with fictional data.
The 0.4.0 installer still uses the earlier results dialog.

## Status and limitations

This is an early open-source project still being tested on real calls. A suggestion can arrive late, misunderstand the question, or give a wrong answer. The interface and behaviour will change as testing continues. Before an important call, check audio capture and the assistant with a short test recording.

- Windows x64 is the supported target; macOS and Linux have not been verified.
- Remote participants are not yet identified by name, and there is no intermediate transcription.
- Cloud reply drafts require an available provider and use that provider's limits.
- A first lookup in an unfamiliar repository can be slower than a later one.
- The interface supports English and Russian, with light, dark, and system themes.
- The installers are unsigned early-release builds. Installation on a clean Windows machine without Microsoft VC Runtime is not yet verified.

<details>
<summary>Compact window</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-compact-en-dark.png?v=62123ce52b8c">
  <img src="docs/screenshots/readme-compact-en-light.png?v=e77c9fe343e6" alt="Synthetic English demo in the LazyCall compact window" width="404">
</picture>
</details>

<details>
<summary>Meeting outcomes</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-results-en-dark.png?v=6f22e1e2b551">
  <img src="docs/screenshots/readme-results-en-light.png?v=c636b4870b72" alt="Synthetic English demo: decisions, task, and open question" width="960">
</picture>
</details>

## Contributing

Bug fixes, UX improvements, translations, tests, and provider adapters are welcome. For a substantial change, open an issue first. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Use GitHub Issues for ordinary bugs and ideas. Report security issues through [SECURITY.md](SECURITY.md), not a public issue. Review and response times depend on maintainer availability.

## Licenses

The original code is licensed under the [MIT License](LICENSE). Dependencies, fonts, models, and native components retain their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
