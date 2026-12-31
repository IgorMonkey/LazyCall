// Only invoked by check-windows-migration.ps1 on a disposable migration runner.
const assert = require("node:assert/strict");
const { readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
const { _electron: electron } = require("playwright");

const [version, stage] = process.argv.slice(2);
const env = process.env;
assert(env.GITHUB_ACTIONS === "true" && env.GITHUB_REPOSITORY === "IgorMonkey/LazyCall"
  && env.GITHUB_EVENT_NAME === "workflow_dispatch" && env.RUNNER_ENVIRONMENT === "self-hosted"
  && env.LAZYCALL_DISPOSABLE_MIGRATION === "1" && env.RUNNER_ARCH === "X64" && env.RUNNER_TEMP
  && process.platform === "win32" && process.arch === "x64", "Requires a disposable Windows x64 migration runner");
const root = path.join(env.RUNNER_TEMP, "lazycall-migration");
const executablePath = path.join(root, "installed", "LazyCall.exe");
const baseline = path.join(root, "synthetic-ids.json");
const name = "Synthetic migration project";
const note = "Verify project access before the next meeting.";

async function check() {
  // Deliberately use the real default profile to catch a changed userData path.
  const instance = await electron.launch({ executablePath, timeout: 60000 });
  try {
    const runtime = await instance.evaluate(({ app }) => ({
      version: app.getVersion(), packaged: app.isPackaged, data: app.getPath("userData"),
    }));
    assert.equal(runtime.version, version);
    assert.equal(runtime.packaged, true);
    assert.equal(runtime.data.toLowerCase(), path.join(env.APPDATA, "CallMe").toLowerCase());
    const page = await instance.firstWindow({ timeout: 60000 });
    await page.waitForFunction(() => window.callme?.settings && document.querySelector("#root"));
    await page.locator('[data-testid="stt-status"][data-state="ready"]').waitFor({ timeout: 150000 });
    if (stage === "seed") {
      assert.deepEqual(await page.evaluate(() => window.callme.listMeetings()), []);
      const ids = await page.evaluate(async ({ name, note }) => {
        const api = window.callme;
        const { values } = await api.settings();
        await api.saveSettings({ ...values, theme: "dark", screenContext: false, autoSummary: false });
        const project = await api.createProject({ name, description: "Synthetic only" });
        await api.selectProject(project.id);
        // The main process starts a real journal. No renderer media capture is requested.
        await api.selectWindow("window:fixture:0");
        const { sessionId } = await api.start();
        await api.note(note, sessionId);
        await api.stop(sessionId);
        return { sessionId, projectId: project.id };
      }, { name, note });
      await writeFile(baseline, JSON.stringify(ids), { flag: "wx" });
    }

    const { sessionId, projectId } = JSON.parse(await readFile(baseline, "utf8"));
    const { project, settings, ids, snapshot, backend } = await page.evaluate(async id => {
      const api = window.callme;
      return {
        project: (await api.workspace()).project,
        settings: (await api.settings()).values,
        ids: (await api.listMeetings()).map(item => item.id),
        snapshot: await api.openMeeting(id),
        backend: (await api.whisperStatus()).backend,
      };
    }, sessionId);
    assert.equal(project.id, projectId);
    assert.equal(project.name, name);
    assert.equal(settings.theme, "dark");
    assert.equal(settings.screenContext, false);
    assert.equal(settings.autoSummary, false);
    assert.deepEqual(ids, [sessionId]);
    assert.equal(snapshot.meeting.projectId, projectId);
    assert.equal(snapshot.meeting.interrupted, false);
    assert.equal(snapshot.note, note);
    assert(["CPU", "CUDA"].includes(backend));
    console.log(JSON.stringify({ stage, version, backend, restored: ["settings", "project", "saved meeting", "note"] }));
  } finally {
    await instance.close();
  }
}

// Bound IPC and shutdown in case the installed app displays a blocking dialog.
setTimeout(() => { console.error("Installed app timed out during " + stage); process.exit(1); }, 300000).unref();
check().catch(error => { console.error(error); process.exitCode = 1; });
