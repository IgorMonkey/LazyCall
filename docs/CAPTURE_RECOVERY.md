# Recover a paused call

[Русский](CAPTURE_RECOVERY.ru.md)

If LazyCall loses a microphone, system audio or the meeting window, it pauses all inputs. A change to the Windows default playback route or a sleep notification also pauses capture. The main and compact windows identify the cause. Ordinary silence does not count as losing a device.

1. Reconnect your microphone or reopen the meeting window. For system audio, check the Windows default playback device and the calling app’s output. Other apps using the same output can be heard too.
2. In the main window, refresh the list if needed and check **Microphone** and **Meeting window**. A closed window must be selected again. Opening the microphone list can briefly turn on the microphone to identify devices. The probe does not save audio.
3. Choose **Continue** to reconnect. If a source is unavailable, you can retry or choose **Finish** to save the meeting so far. The app does not switch to a different source or resume automatically when you wake the computer.

The timer includes the interruption. The transcript marks the recording gap and its cause. Reopen the meeting to see the same markers. A gap without an end time means capture never resumed. Notes and existing lines stay in the same meeting. Audio during the gap and unfinished speech at the interruption cannot be reconstructed. Changes to an individual app’s output may be invisible to Windows capture. Check the participant meter if the call goes quiet.

## Verification

The synthetic checks are `node scripts/check-assistant-ui.cjs --capture-recovery` and `node scripts/check-recording-controls.cjs` after building. The latter uses the local recognition runtime and a synthetic speech WAV. It emits power events in the test instance only.

Optional Windows hardware check with a test meeting and synthetic speech only

- Unplug the selected USB microphone, reconnect it and verify levels after Continue.
- Change the Windows default audio output. Verify the correct device and both channels before continuing the conversation.
- Close the selected window, choose a replacement and verify the preview updates. No other window should appear before selection.
- Put the computer to sleep, wake it, continue and repeat once. Check timestamps, notes, one gap per interruption and no duplicated speech after reopening.

## Design references

[Meet device selection](https://support.google.com/meet/answer/10409699?hl=en) informed keeping source controls inside the meeting. [Fluent message bars](https://fluent2.microsoft.design/components/web/react/core/messagebar/usage) and [NN/g’s 2023 error guidance](https://www.nngroup.com/articles/error-message-guidelines/) support a visible cause beside a recovery action. [Electron power events](https://www.electronjs.org/docs/latest/api/power-monitor/) and [media device changes](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/devicechange_event) indicate interruptions that should prompt a check. They cannot verify that a specific caller is audible.
