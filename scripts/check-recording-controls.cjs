const { _electron: electron } = require("playwright");
const { mkdtemp, mkdir, readFile, readdir, writeFile, lstat, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const until = async (check, message, timeout = 30000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) { if (await check()) return; await new Promise(resolve => setTimeout(resolve, 75)); }
  throw new Error(message);
};

(async () => {
  const data = await mkdtemp(path.join(tmpdir(), "callme-recording-controls-"));
  const packaged = process.env.CALLME_PACKAGED_EXE;
  const env = packaged ? { ...process.env } : { ...process.env, CALLME_TEST_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  await mkdir("test-results", { recursive: true });
  const instance = await electron.launch({
    executablePath: packaged || require("electron"),
    args: [...(packaged ? ["--user-data-dir=" + data] : [process.cwd()]), "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + path.resolve("test-results/speech-16k.wav")], env, timeout: 30000
  });
  try {
    const page = await instance.firstWindow();
    await require("./prepare-ui-fixture.cjs")(page);
    await page.getByRole("heading", { name: "LazyCall", exact: true }).waitFor();
    await page.locator('[data-testid="stt-status"][data-state="ready"]').waitFor({ timeout: 150000 });
    await page.evaluate(async wav => {
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      const originalDisplay = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      // Independent, looping remote speech keeps the resume check meaningful even if
      // the Chromium fake microphone ends its file while the meeting is paused.
      const context = new AudioContext();
      const buffer = await context.decodeAudioData(Uint8Array.from(atob(wav), char => char.charCodeAt(0)).buffer);
      navigator.mediaDevices.getUserMedia = async constraints => {
        const stream = await original(constraints);
        window.__captureTestMic = stream.getAudioTracks()[0];
        return stream;
      };
      navigator.mediaDevices.getDisplayMedia = async constraints => {
        const display = await originalDisplay({ ...constraints, audio: false });
        window.__displayVideo = display.getVideoTracks()[0];
        for (const track of display.getAudioTracks()) {
          display.removeTrack(track);
          track.stop();
        }
        const speech = context.createBufferSource(), output = context.createMediaStreamDestination();
        speech.buffer = buffer;
        speech.loop = true;
        speech.connect(output);
        speech.start();
        await context.resume();
        display.addTrack(output.stream.getAudioTracks()[0]);
        return display;
      };
    }, (await readFile("test-results/speech-16k.wav")).toString("base64"));
    const reportFile = path.join(data, "demo.html");
    await writeFile(reportFile, require("./request-search-demo.cjs").demoHtml("ru", true));
    await instance.evaluate(async ({ BrowserWindow, ipcMain, globalShortcut }, file) => {
      // Exercise the product's callback without injecting keys into other apps.
      global.__simulateConflict = true;
      globalShortcut.register = (key, fn) => {
        if (key !== "Ctrl+Alt+F9") throw Error("Unexpected clip shortcut");
        if (global.__simulateConflict) return false;
        global.__clipKey = fn;
        return true;
      };
      const release = globalShortcut.unregister.bind(globalShortcut);
      globalShortcut.unregister = key => {
        if (key === "Ctrl+Alt+F9") global.__clipKey = undefined;
        else release(key);
      };
      global.__captureCounts = { audio: 0, frame: 0, self: 0, remote: 0 };
      ipcMain.on("capture:audio", (_, job) => { global.__captureCounts.audio++; global.__captureCounts[job.source]++; });
      ipcMain.on("capture:frame", () => { global.__captureCounts.frame++; });
      const target = new BrowserWindow({ width: 1200, height: 660, useContentSize: true, autoHideMenuBar: true,
        show: true, title: "LazyCall — pause fixture", webPreferences: { sandbox: true } });
      await target.loadFile(file);
      BrowserWindow.getAllWindows().find(window => window.getTitle() === "LazyCall").focus();
    }, reportFile);
    const initialSettings = await page.evaluate(() => window.callme.settings());
    assert(!path.relative(data, initialSettings.dataDirectory).startsWith(".."), "Test session data must stay under its isolated user-data directory");
    await page.getByRole("button", { name: "Обновить список окон и устройств" }).click();
    await page.getByRole("combobox", { name: "Окно созвона", exact: true }).click();
    await page.getByRole("option", { name: "LazyCall — pause fixture", exact: true }).click();
    await page.getByRole("button", { name: "Начать встречу", exact: true }).click();
    await page.getByText("Идёт встреча", { exact: true }).waitFor({ timeout: 20000 });
    await until(async () => (await instance.evaluate(() => global.__captureCounts)).frame > 0, "Initial frame was not delivered");
    await page.getByRole("button", { name: "Экран и файлы", exact: true }).click();
    await page.getByText(/Сохранён кадр .*Codex/).waitFor();
    await page.keyboard.press("Escape");
    const sessionsDirectory = initialSettings.dataDirectory;
    const session = (await readdir(sessionsDirectory))[0];
    const listFrames = () => page.evaluate(id => window.callme.listFrames(id), session);
    await page.getByRole("button", { name: "Снимок", exact: true }).click();
    await until(async () => (await listFrames()).some(frame => frame.burst), "A quick screenshot must be local-only");
    const single = (await listFrames()).find(frame => frame.burst);
    const captureMenu = page.getByRole("button", { name: "Кадры и клипы", exact: true });
    await captureMenu.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const stopBurst = page.getByRole("button", { name: "Остановить серию", exact: true });
    assert(await stopBurst.evaluate(node => document.activeElement === node), "A keyboard user must be able to stop a burst immediately");
    await until(async () => (await listFrames()).filter(frame => frame.burst && frame.burst !== single.burst).length >= 2,
      "A manual series must capture consecutive frames on a stable screen");
    const marker = page.getByRole("button", { name: /Серия кадров \(/ });
    await marker.click();
    await page.locator(".frame-stage img").waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".frame-viewer").waitFor({ state: "hidden" });
    if (await stopBurst.isVisible()) await stopBurst.click();
    const target = instance.windows().find(window => new URL(window.url()).pathname.endsWith("/demo.html"));
    const enableReplay = async (conflict = false) => {
      await page.getByRole("button", { name: "Экран и файлы", exact: true }).click();
      const toggle = page.getByRole("checkbox", { name: "Хранить последние 10 секунд" });
      assert.equal(await toggle.isChecked(), false, "Rolling capture must be opt-in");
      await toggle.check();
      await page.getByText(conflict ? "Ctrl+Alt+F9 недоступно. Используйте кнопку клипа." : "Ctrl+Alt+F9 сохраняет последние секунды.").waitFor();
      const prior = await listFrames();
      await page.getByRole("region", { name: "Экран созвона" }).getByRole("button", {
        name: conflict ? /Сохранить (?:последние )?\d+ с/ : "Сохранить последние 10 с"
      }).waitFor();
      const preview = page.locator(".materials-screen video");
      await until(() => preview.evaluate(video => video.currentTime > 0 && video.videoWidth > 0), "Expected live preview");
      assert(await preview.evaluate(video => video.srcObject.getTracks().length === 1 &&
        video.srcObject.getVideoTracks()[0] === window.__displayVideo), "Reuse only the selected source's video track");
      if (!conflict) {
        await target.locator('body[data-step="2"]').waitFor();
        await page.screenshot({ path: "test-results/meeting-replay.png", animations: "disabled" });
      }
      await page.keyboard.press("Escape");
      await page.locator(".materials-dialog").waitFor({ state: "hidden" });
      return prior;
    };
    await enableReplay(true);
    await until(async () => (await instance.evaluate(() => global.__captureCounts)).audio > 0, "Initial synthetic PCM was not delivered", 90000);
    const beforePause = await instance.evaluate(() => ({ ...global.__captureCounts }));
    await page.getByRole("button", { name: "Пауза", exact: true }).click();
    await page.getByText("Запись на паузе", { exact: true }).waitFor({ timeout: 15000 });
    await page.getByText("Звук и кадры не поступают", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Экран и файлы", exact: true }).click();
    await page.getByRole("region", { name: "Экран созвона" }).waitFor();
    assert.equal(await page.locator(".materials-screen .preview").count(), 0, "Pause must hide the borrowed preview");
    await page.keyboard.press("Escape");
    await page.locator(".materials-dialog").waitFor({ state: "hidden" });
    await page.evaluate(() => window.__captureTestMic.dispatchEvent(new Event("mute")));
    await page.evaluate(() => window.__captureTestMic.dispatchEvent(new Event("unmute")));
    // A final pre-pause phrase is allowed to flush before the renderer pause resolves.
    await page.waitForTimeout(500);
    const settledPaused = await instance.evaluate(() => ({ ...global.__captureCounts }));
    await until(async () => !(await page.evaluate(() => window.callme.whisperStatus())).pending, "Pre-pause queue did not drain");
    const eventsFile = path.join(sessionsDirectory, session, "events.jsonl");
    const countEvents = async () => {
      const events = (await readFile(eventsFile, "utf8")).trim().split("\n").filter(Boolean).map(JSON.parse);
      return { transcript: events.filter(event => event.type === "transcript.final").length, frame: events.filter(event => event.type === "frame.selected").length };
    };
    const nativePausedBefore = await countEvents();
    await page.evaluate(() => {
      window.callme.audio("self", 20000, 20100, new Int16Array(1600).buffer);
      window.callme.frame("data:image/jpeg;base64,AA==", 20000);
    });
    await page.waitForTimeout(500);
    assert.deepEqual(await countEvents(), nativePausedBefore, "Native pause gate must reject direct audio/frame IPC injection");
    const afterInjection = await instance.evaluate(() => ({ ...global.__captureCounts }));
    await page.screenshot({ path: "test-results/recording-controls-paused.png" });
    await page.waitForTimeout(2600);
    const paused = await instance.evaluate(() => ({ ...global.__captureCounts }));
    assert.deepEqual(paused, afterInjection, "Paused renderer must not emit new PCM or frames after its pre-pause flush");
    await instance.evaluate(() => { global.__simulateConflict = false; });
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await page.getByText("Идёт встреча", { exact: true }).waitFor({ timeout: 15000 });
    await until(async () => (await instance.evaluate(() => global.__captureCounts)).frame > paused.frame, "Frames did not resume");
    await until(async () => {
      const current = await instance.evaluate(() => global.__captureCounts);
      return current.self > paused.self && current.remote > paused.remote;
    }, "Synthetic PCM did not resume on both channels", 45000);
    const prior = await enableReplay();
    // Let the first prediction group expire and make sure no files were emitted.
    await page.waitForTimeout(1400);
    assert.deepEqual(await listFrames(), prior);
    await instance.evaluate(() => global.__clipKey());
    await until(async () => (await listFrames()).some(frame => frame.clipMs), "Hotkey must save the preceding seconds");
    const replay = (await listFrames()).find(frame => frame.clipMs);
    assert(replay.clipMs > 9000 && replay.clipMs <= 10000, "Replay must expire old frames, not capture a new 10s clip");
    await page.getByRole("button", { name: /^Клип \(/ }).click();
    await page.getByRole("button", { name: "Воспроизвести клип" }).click();
    const player = page.locator(".frame-stage video");
    await until(() => player.evaluate(node => node.currentTime > .2 && node.videoWidth > 0),
      "The retained key frame must decode after old frames expire");
    await page.getByRole("button", { name: "Приостановить клип" }).click();
    await page.getByRole("slider", { name: "Позиция в клипе" }).click();
    await until(() => player.evaluate(node => !node.seeking && node.currentTime > 4), "Replay must support seeking");
    await page.keyboard.press("Escape");
    await page.locator(".frame-viewer").waitFor({ state: "hidden" });
    await page.evaluate(() => window.__captureTestMic.dispatchEvent(new Event("mute")));
    await page.locator(".capture-recovery").waitFor();
    assert.equal(await page.evaluate(() => window.__captureTestMic.readyState), "ended");
    await page.locator(".capture-recovery .toggle-pause:enabled").press("Enter");
    await page.getByText("Идёт встреча", { exact: true }).waitFor();
    await page.evaluate(() => {
      window.callme.audio("self", 999000, 999100, new Int16Array(1600).buffer, "stale-session");
      window.callme.frame("data:image/jpeg;base64,AA==", 999000, "stale-session");
    });
    await instance.evaluate(({ powerMonitor }) => { powerMonitor.emit("suspend"); powerMonitor.emit("resume"); });
    await page.locator(".capture-recovery").waitFor();
    await page.locator(".capture-gap").nth(1).waitFor();
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await page.getByText("Идёт встреча", { exact: true }).waitFor();
    // A reconnect must forget the buffer and restore the ordinary forward clip.
    await captureMenu.click();
    await page.getByRole("menuitem", { name: "Клип без звука", exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await target.locator('body[data-step="4"]').waitFor();
    await target.locator('body[data-step="0"]').waitFor();
    await instance.evaluate(() => global.__clipKey());
    await page.locator('.clip-action[aria-pressed="true"]').waitFor();
    await page.waitForTimeout(2600);
    await page.getByRole("button", { name: "Пауза", exact: true }).click();
    await page.getByText("Запись на паузе", { exact: true }).waitFor({ timeout: 15000 });
    const secondPause = await instance.evaluate(() => ({ ...global.__captureCounts }));
    assert(await instance.evaluate(() => !global.__clipKey), "Pause must release the global shortcut");
    const clips = (await listFrames()).filter(frame => frame.clipMs);
    assert.equal(clips.length, 2, "Only the explicit replay and the forward clip should be saved");
    const [, clip] = clips;
    assert(clip.clipMs >= 2000 && clip.clipMs < 10000, "Pause must stop the clip before the recording limit");
    await page.getByRole("button", { name: /^Клип \(/ }).last().click();
    const video = page.locator(".frame-stage video");
    await page.getByRole("button", { name: "Воспроизвести клип" }).click();
    await until(() => video.evaluate(node => node.currentTime > .4 && node.videoWidth > 0 && node.videoHeight > 0),
      "A playable clip must decode real frames");
    await page.getByRole("button", { name: "Приостановить клип" }).click();
    const slider = page.getByRole("slider", { name: "Позиция в клипе" });
    await slider.press("Home");
    await until(() => video.evaluate(node => !node.seeking && node.currentTime < .1), "Clip must rewind");
    await slider.click();
    await until(() => video.evaluate((node, at) => !node.seeking && Math.abs(node.currentTime - at) < .15, clip.clipMs / 2000),
      "The scrubber must seek to the selected frame");
    await page.screenshot({ path: "test-results/meeting-clip.png", animations: "disabled" });
    await page.getByRole("button", { name: "Стоп-кадр" }).click();
    await page.getByRole("button", { name: "Добавить копию" }).click();
    await page.locator(".frame-stage img").waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".frame-viewer").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Завершить", exact: true }).click();
    await page.getByText("Встреча сохранена", { exact: true }).waitFor({ timeout: 25000 });
    assert.deepEqual(await instance.evaluate(() => ({ ...global.__captureCounts })), secondPause, "Stopping a paused capture must not reopen audio or frames");
    const events = (await readFile(eventsFile, "utf8")).trim().split("\n").map(JSON.parse);
    const types = events.map(event => event.type);
    assert(types.includes("capture.paused") && types.includes("capture.resumed"), "Native journal must acknowledge pause and resume");
    assert(types.includes("session.stopped"), "Stop while paused must close the same session");
    const restored = await page.evaluate(id => window.callme.openMeeting(id), session);
    assert.deepEqual((await listFrames()).filter(frame => frame.clipMs), clips);
    const still = (await listFrames()).find(frame => frame.still);
    assert(still && Math.abs(still.atMs - clip.atMs - clip.clipMs / 2) < 150,
      "A copied still must keep the seeked position in the original recording");
    const readClip = id => page.evaluate(([meeting, frame]) => window.callme.readClip(meeting, frame), [id, clip.id]);
    await assert.rejects(readClip("stale-session"), "A clip must never resolve against another meeting");
    const bytes = Buffer.from(await readClip(session));
    await writeFile("test-results/meeting-clip.webm", bytes);
    const reopened = await listFrames();
    assert.deepEqual(reopened.filter(frame => frame.burst === single.burst), [single], "A quick screenshot must remain separate from the next burst");
    const series = reopened.filter(frame => frame.burst && frame.burst !== single.burst);
    assert(series.length >= 2 && series.length <= 10 && series.every(frame => frame.burst === series[0].burst),
      "A reopened meeting must preserve the bounded series");
    const readShot = id => page.evaluate(([meeting, frame]) => window.callme.readFrame(meeting, frame), [id, series[0].id]);
    const source = await readShot(session);
    assert.match(source, /^data:image\/jpeg;base64,\/9j\//);
    // A bad crop must fail closed instead of exporting the complete window.
    const pickFolder = () => instance.evaluate(({ dialog }, folder) => {
      const original = dialog.showOpenDialog;
      dialog.showOpenDialog = async () => {
        dialog.showOpenDialog = original;
        return { canceled: false, filePaths: [folder] };
      };
    }, data);
    const exportWithCrop = crop => page.evaluate(([meeting, frame, video, area]) =>
      window.callme.saveTaskBundle("# Review access\n\nCheck the selected screen.", "en", meeting, [frame, video], { [frame]: area }),
      [session, series[0].id, clip.id, crop]);
    await pickFolder();
    await assert.rejects(exportWithCrop({ x: .75, y: 0, width: .5, height: .5 }));
    await pickFolder();
    const bundle = await exportWithCrop({ x: 0, y: 0, width: .5, height: .5 });
    assert.deepEqual((await readdir(bundle)).sort(), ["clip-01.webm", "frame-01.jpg", "task.md"]);
    assert((await readFile(path.join(bundle, "clip-01.webm"))).equals(bytes));
    const size = await instance.evaluate(({ nativeImage }, [url, file]) => ({
      source: nativeImage.createFromDataURL(url).getSize(), crop: nativeImage.createFromPath(file).getSize()
    }), [source, path.join(bundle, "frame-01.jpg")]);
    assert(size.source.width > 0 && size.source.height > 0);
    assert.deepEqual(size.crop, { width: Math.round(size.source.width / 2), height: Math.round(size.source.height / 2) });
    assert.equal(await readShot(session), source, "The original screenshot must remain unchanged in the meeting");
    await assert.rejects(readShot("stale-session"), "A frame ID must never resolve against another meeting");
    assert(!events.some(event => event.type === "frame.selected" && event.payload.atMs === 999000),
      "A late frame from a previous session must never become the current screen");
    assert.deepEqual(restored.gaps.map(gap => gap.reason), ["microphone", "sleep"], "Paired sleep events must save only one gap");
    assert(restored.gaps.every(gap => gap.endMs >= gap.startMs), "Recovery must preserve the meeting clock");
    const pause = events.find(event => event.type === "capture.paused");
    const resume = events.find(event => event.type === "capture.resumed");
    assert(Date.parse(resume.payload.atUtc) >= Date.parse(pause.payload.atUtc), "Pause/resume journal time must be monotonic");
    const health = events.filter(event => event.type === "health").map(event => event.payload.message).join(" ");
    assert(health.includes("Микрофон временно отключён") && health.includes("Микрофон снова передаёт звук"), "Track mute/unmute must surface useful health messages");
    const report = { status: "passed", packaged: !!packaged, counts: { beforePause, settledPaused, afterInjection, paused, resumed: await instance.evaluate(() => ({ ...global.__captureCounts })) }, checks: ["renderer PCM/frame gate", "native direct-IPC pause gate", "native pause journal", "same-session resume timeline", "stop while paused", "track mute/unmute health", "microphone reconnection", "sleep and resume", "saved gaps", "stale frame rejection"], fixture: "isolated Electron fake microphone and owned dynamic capture window" };
    report.clips = { replayMs: replay.clipMs, forwardMs: clip.clipMs };
    report.checks.push("bounded opt-in replay", "shortcut conflict and pause reset", "pause finalizes video", "playback and seek", "clip and still restored", "local clip and crop export");
    await writeFile("test-results/recording-controls.json", JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify(report));
  } finally {
    await instance.evaluate(({ BrowserWindow }) => { for (const window of BrowserWindow.getAllWindows()) if (window.getTitle() === "LazyCall — pause fixture") window.destroy(); }).catch(() => {});
    await instance.close();
    if (path.dirname(data) === path.resolve(tmpdir()) && path.basename(data).startsWith("callme-recording-controls-") &&
        !(await lstat(data)).isSymbolicLink()) await rm(data, { recursive: true, force: true, maxRetries: 3 });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
