# LazyCall

[![CI](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml/badge.svg)](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/IgorMonkey/LazyCall?label=license)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078D6)
![Release](https://img.shields.io/badge/release-0.7.0-ff897a)

**How do you explain AI-written code on a call?**

LazyCall transcribes meetings locally and links decisions to the original conversation. Get a suggested reply or check an answer against your code during the call. Afterwards, turn the agreement into a task for your team or coding assistant.

[**Download for Windows**](https://github.com/IgorMonkey/LazyCall/releases/latest) | [**Open video separately**](https://raw.githubusercontent.com/IgorMonkey/LazyCall/v0.7.0/docs/demo/meeting-en.mp4) | [Русский](README.ru.md)

https://github.com/user-attachments/assets/88854469-3002-4d44-bbdf-bc47e13e993a

Can a manager see another team’s requests? In 42 seconds, the team checks the code, marks a failing test on a screenshot and attaches it to a task for Codex. All meeting data is fictional.

[Screenshots](docs/SCREENSHOTS.md) · [Contributing](CONTRIBUTING.md) · [Privacy](docs/PRIVACY.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Roadmap](docs/ROADMAP.md)

## Download `0.7.0`

- [`LazyCall-Web-Setup-0.7.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.7.0/LazyCall-Web-Setup-0.7.0.exe) — downloads the app and speech model during setup.
- [`LazyCall-Setup-0.7.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.7.0/LazyCall-Setup-0.7.0.exe) — includes the app, speech model and runtime for offline setup.
- [`SHA256SUMS.txt`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.7.0/SHA256SUMS.txt) — verify the file you download.

These early builds are unsigned. Windows may show a SmartScreen warning. Read [how to understand the warning and verify a download](docs/WINDOWS_SIGNING.md). Speech recognition requires Microsoft Visual C++ x64. A clean install without that runtime is still unverified. [Installation help](docs/TROUBLESHOOTING.md)

The first upgrade from 0.5.0 downloads the entire installer. [Later updates](docs/UPDATE_DOWNLOADS.md) can reuse unchanged blocks.

## Before the call

1. Select the microphone and meeting window. **Check audio** tests both channels for ten seconds without saving a recording. System audio can include other apps on the same output device.
2. Open **Goal and materials** to add context. In Split view, use the folder icon (**Screen & files**). For a repeat call, select the project to see earlier decisions. You can start without a project or account.
3. For suggested replies, connect an [assistant](#ai-providers). To check code with Codex, choose a project folder for read-only access. Click **Start meeting**.

Use the project name in the header to switch projects. The history icon beside a project lets you browse its meetings while keeping the current project active. Open a meeting to switch to its project, or press `Esc` to return to the list. [Project results](docs/JOURNEYS.md#project-results) brings confirmed decisions, tasks and questions from all meetings together.

## Meeting timeline

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-pinned-en-dark.png?v=70d73901f023"><img src="docs/screenshots/readme-pinned-en-light.png?v=8e514f03abf6" alt="Assistant reply next to its source message" width="960"></picture>

New profiles start in **Reply sidebar**. The card appears with the first answer. Use the layout icon in the header to change the view. Click its quote to jump back to the question. Choose **Inline replies** for inline answers or **Split view** for separate panes. Switching layouts preserves the recording and your drafts.

- **Suggest an answer** uses the latest participant message. Type a follow-up and press `Enter` to ask your own question. In split view, the action beside the quote suggests a reply and keeps your typed question.
- Click a speaker bubble to mark a decision, task or open question while it is fresh.
- The folder icon opens **Screen & files**. The checklist opens **Meeting results**. Capture a fresh frame before asking Codex about a design.
- `Ctrl+Alt+Space` toggles the compact window. `Ctrl+Alt+Enter` requests a reply while recording.

## Meeting review

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-review-en-dark.png?v=ee52d4ada20f"><img src="docs/screenshots/readme-review-en-light.png?v=989191b07cf8" alt="Choosing agreements after the meeting" width="960"></picture>

1. Click **Finish**. For a Markdown copy of the conversation, choose **Export meeting**. For a task, click a timestamp to check the source messages.
2. Choose items or **Select all**. **Confirm and prepare task** saves the selected drafts and opens the task editor. Use **Edit** to review items with corrected sources first.
3. Copy the task into a tracker, choose **Save task** for Markdown or **Open in Codex**. By default the new folder contains only `task.md`. Review the prompt and send it yourself.

### Capture a bug

- **Screenshot** saves one local frame. In a task, choose **Annotate screenshot** to mark a copy. Cancel keeps your original selection.
- To record what happens next, open the menu beside **Screenshot** and choose **Silent clip**, or press **Ctrl+Alt+F9**. Press again to stop early.
- To catch a bug **after it happens**, turn on **Keep the last 10 seconds** in **Screen & files** beforehand. The same shortcut now saves the available buffer. Pause clears it and turns it off.
- Open a [saved clip](docs/SCREENSHOTS.md#meeting-screenshots), scrub to the problem and choose **Still frame**. Mark a copy or select a region. Use **Redact** for private details.
- With Codex connected, select screenshots and choose **Analyze in Codex**. Review the images before sending. The result appears in the meeting chat.

**Save with attachments** writes the task and up to ten selected files to a new folder. Clips stay local. Remove them to open a draft in Codex. Copying includes text only.

LazyCall saves the first prepared task and subsequent edits locally. If you leave the editor via **View recording**, choose **Resume task** to return. Later, use **Meetings → Resume task** to restore the text, selected files and crops. **New meeting** prepares the next call with pending tasks and questions. [Follow the walkthrough](docs/JOURNEYS.md).

**Meetings** searches local titles, projects, transcripts, notes, results and chat. Select **All projects** to search outside the active project. **Back to search** returns to the same list. For a web lookup, type a question in the assistant and choose **Web search**. Only this request allows web search.

**All materials in Codex** includes unselected items too. Choose **Existing chat**, copy the prompt and paste it into your conversation. For recurring calls, link a local `codex://threads/…` URL to the project. This works without a plugin.

If you only have notes, **Create from notes** opens the draft directly. Wait for the saved status before leaving. If saving fails, retry or export a copy.

## Transcription and recovery

Whisper runs locally on CPU or NVIDIA CUDA. **Settings → Recording** offers an optional [Base model](docs/SPEECH_MODELS.md) (60 MB). It was faster on our test CPU but made more errors in Russian. The bundled model stays available offline.

If audio drops out, [check the recording sources](docs/CAPTURE_RECOVERY.md). After a crash, reopen the saved part of the call. You can inspect the support report before copying it.

## AI providers

**Codex** can check answers against files in the folder you choose. Connect an installed Codex CLI under **Settings → Assistant**. LazyCall uses a separate profile, so you may need to sign in again.

**Text API** receives your manual request and the current transcript. It cannot access files, notes, screen frames, previous chats or web search. Remote endpoints require HTTPS and an API key. Check the destination and pricing before connecting.

LazyCall never switches providers automatically. We tested the streaming protocol with a local test server. [API setup and key storage](docs/PROVIDER_CONTRACT.md)

## Data and privacy

Meetings, notes, window captures and settings stay in `%APPDATA%\CallMe` after uninstalling. A Codex request can include excerpts, materials, code and an optional window capture. [What leaves your device](docs/PRIVACY.md)

To delete a meeting, leave it and choose **Meetings → Delete**. Check the title and date before confirming. Exports, backups and previously sent data remain.

**Settings → Data** shows local storage use. The [weekly report](docs/WEEKLY_REPORT.md) stays on your device and is off by default.

Record calls only with the consent required for the participants and jurisdiction. Never put real recordings, transcript excerpts, screenshots, tokens, or private-source excerpts in a public issue.

## Limitations

LazyCall supports Windows x64 with English and Russian interfaces. Remote speakers are grouped together. Replies can arrive late or contain mistakes. Check them against the conversation and the source code.

We’re assessing support for [Linux](docs/LINUX_SUPPORT.md) and [macOS](docs/MACOS_SUPPORT.md). Neither platform has a release yet.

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

## Contributing

Bug fixes, UX improvements, translations, tests, and provider adapters are welcome. For a substantial change, open an issue first. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Use GitHub Issues for ordinary bugs and ideas. Report security issues through [SECURITY.md](SECURITY.md), not a public issue. Review and response times depend on maintainer availability.

## Licenses

The original code is licensed under the [MIT License](LICENSE). Dependencies, fonts, models, and native components retain their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
