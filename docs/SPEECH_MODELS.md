# Offline speech recognition

[Русский](SPEECH_MODELS.ru.md)

**Settings → Recording → Speech model** controls how Whisper turns speech into text. Both multilingual models work offline in Russian and English. This setting leaves the assistant, its provider and its access to meeting materials unchanged.

| Model | Download | On disk | First text in Russian / English |
| --- | --- | --- | --- |
| Large v3 Turbo Q5_0 | Included in LazyCall | 574 MB | 8.77 s / 8.60 s |
| Base Q5_1 | 60 MB from Hugging Face | 60 MB extra | 0.47 s / 0.51 s |

Sizes are rounded decimal MB for the model files. Timings come from [one synthetic Windows CPU test](WHISPER_BENCHMARK.md) on a Ryzen 7 7800X3D. Base produced text sooner, but misheard a Russian API deadline and invented names during silence. Both models matched the clean English example after normalization. Check important terms, names and dates. These results do not predict performance on another computer.

## Try Base

1. Finish any active meeting. Open **Settings → Recording** and choose **Download Base**. Only this action requests the model file from Hugging Face. The download sends no meeting content.
2. Wait for verification. LazyCall checks the expected file size and SHA-256 before making Base available. You can switch tabs or close Settings during the transfer. Reopen Recording to check progress or choose **Cancel download**. Saving settings is unavailable during the transfer.
3. Select **Base Q5_1** under **Speech model** and choose **Save**. With the keyboard, use Tab to reach the list, arrow keys to navigate and Enter to select. Downloading alone leaves the current model in use.

## Return to the bundled model

Select **Large v3 Turbo Q5_0** and save. To free disk space, reopen Recording and choose **Remove Base**. Only an inactive, unselected Base file can be removed. Removing it takes effect immediately. The bundled model stays installed, including on upgrades from versions without this setting.

## If something goes wrong

- **Offline or low on disk space.** Keep using the bundled model. Reconnect or free at least 60 MB in the LazyCall profile, then retry. If writing fails, check access to the application data directory.
- **Cancelled, interrupted or invalid download.** LazyCall discards incomplete files, including leftovers on the next launch. Retry starts from the beginning. An unverified file cannot replace the active model.
- **Switch failed.** LazyCall keeps the previous selection if the engine fails to start. Select the bundled model, then remove and download Base again if necessary. If Base is missing or fails verification at startup, LazyCall falls back to the bundled model and shows a notice.

## Design and verification

The explicit download follows the [Windows live captions flow](https://support.microsoft.com/en-us/accessibility/windows/use-live-captions-to-better-understand-audio). The transfer shows a percentage while its size is known, then a verification state before success, following [Fluent progress guidance](https://fluent2.microsoft.design/components/web/react/core/progressbar/usage) and [Nielsen Norman Group’s earlier research on waiting](https://www.nngroup.com/articles/progress-indicators/).

After building, run `node scripts/check-assistant-ui.cjs --speech-models` for the synthetic renderer check. It uses no real audio or model downloads.
