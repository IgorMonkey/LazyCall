# LazyCall

[![CI](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml/badge.svg)](https://github.com/IgorMonkey/LazyCall/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/IgorMonkey/LazyCall?label=license)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078D6)
![Release](https://img.shields.io/badge/release-0.6.0-ff897a)

**How do you explain AI-written code on a call?**

LazyCall transcribes meetings locally and links decisions to the original conversation. Get a suggested reply or check an answer against your code during the call. Afterwards, turn the agreement into a task for your team or coding assistant.

[**Download for Windows**](https://github.com/IgorMonkey/LazyCall/releases/latest) | [**Open video separately**](https://cdn.jsdelivr.net/gh/IgorMonkey/LazyCall@v0.6.0/docs/demo/meeting-en.mp4) | [Русский](README.ru.md)

https://github.com/user-attachments/assets/f8f728d3-8f5e-40da-a8c9-6c5ca31a158b

Can a manager see another team’s requests? In this 38-second demo, the team checks the code and drafts a test for that access rule. All meeting data is fictional.

[Screenshots](docs/SCREENSHOTS.md) · [Contributing](CONTRIBUTING.md) · [Privacy](docs/PRIVACY.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Roadmap](docs/ROADMAP.md)

## Download `0.6.0`

- [`LazyCall-Web-Setup-0.6.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.6.0/LazyCall-Web-Setup-0.6.0.exe) — about 820 KiB. Downloads about 919 MiB during installation.
- [`LazyCall-Setup-0.6.0.exe`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.6.0/LazyCall-Setup-0.6.0.exe) — about 1.04 GiB. Includes the speech model and runtime.
- [`SHA256SUMS.txt`](https://github.com/IgorMonkey/LazyCall/releases/download/v0.6.0/SHA256SUMS.txt) — verify the file you download.

These early builds are unsigned. Windows may show a SmartScreen warning. Speech recognition requires Microsoft Visual C++ x64. A clean install without that runtime is still unverified. [Installation help](docs/TROUBLESHOOTING.md)

The first upgrade from 0.5.0 downloads the entire installer. [Later updates](docs/UPDATE_DOWNLOADS.md) can reuse unchanged blocks.

## Before the call

1. Select the microphone and meeting window. **Check audio** tests both channels for ten seconds without saving a recording. System audio can include other apps on the same output device.
2. Add a goal or documents under **Screen & files**. For a repeat call, select the project to see earlier decisions. You can start without a project or account.
3. For suggested replies, connect an [assistant](#ai-providers). To check code with Codex, choose a project folder for read-only access. Click **Start meeting**.

## Meeting timeline

The screenshots below show the current source build. The 0.6.0 installer has earlier layout names and review controls.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-pinned-en-dark.png?v=6ecefc9a4c25"><img src="docs/screenshots/readme-pinned-en-light.png?v=9f4cf0f70f83" alt="Assistant reply next to its source message" width="960"></picture>

The screenshot shows **Reply sidebar**. The latest reply stays beside the conversation. Click its quote to jump back to the question. Choose **Inline replies** for inline answers or **Split view** for separate panes. Switching layouts preserves the recording and your drafts.

- **Suggest an answer** uses the latest participant message. Type a follow-up and press `Enter` to ask your own question.
- Click a speaker bubble to mark a decision, task or open question while it is fresh.
- **Screen & files** shows when a frame was saved. Capture a fresh frame before asking Codex about a design.
- `Ctrl+Alt+Space` toggles the compact window. `Ctrl+Alt+Enter` requests a reply while recording.

## Meeting review

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/readme-review-en-dark.png?v=726dd3e43c11"><img src="docs/screenshots/readme-review-en-light.png?v=c4d188d5ff66" alt="Choosing agreements after the meeting" width="960"></picture>

1. Click **Finish**. For a Markdown copy of the conversation, choose **Export meeting**. For a task, click a timestamp to check the source messages.
2. Choose items or **Select all**. **Confirm and prepare task** saves the selected drafts and opens the task editor. Use **Edit** to review items with corrected sources first.
3. Copy the task into a tracker, save Markdown or choose **Open in Codex**. By default the new folder contains only `task.md`. Review the prompt and send it yourself.

**Screen shares in the [source build](#build-from-source).** When a teammate walks through a bug, click **10s burst** next to the window name. With screen context enabled for Codex, LazyCall saves up to one screenshot per second. Click again to stop early. Open the series in the timeline or use **Choose screenshots** after the call to [check the nearby words](docs/SCREENSHOTS.md#meeting-screenshots). Attach up to ten images individually or as a series. **Save with screenshots** creates a folder with the task and selected JPEGs. **Open in Codex** includes the same files. Copying is text only.

**All materials in Codex** includes unselected items too. Choose **Existing chat**, copy the prompt and paste it into your conversation. For recurring calls, link a local `codex://threads/…` URL to the project. This works without a plugin.

Reopen a saved meeting in **Meetings → Review**. Save your edited task as Markdown before switching meetings or closing the app.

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
