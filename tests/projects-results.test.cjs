const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtemp, writeFile, mkdir, symlink, rmdir, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");

const build = process.env.CALLME_TEST_BUILD || path.join(__dirname, "../dist-electron");
const { ProjectStore } = require(path.join(build, "project-store"));
const { MeetingStore } = require(path.join(build, "meeting-store"));
const { deleteMeeting } = require(path.join(build, "meeting-storage"));
const { setRecapHandled, setOverviewHandled, linkTasks, moveMeeting } = require(path.join(build, "recap"));
const { TaskDraftStore } = require(path.join(build, "task-drafts"));
const { Journal } = require(path.join(build, "journal"));
const { validateResults, parseGeneratedResults, mergeGeneratedResults, formatResultsMarkdown } = require(path.join(build, "results"));
const temporary = () => mkdtemp(path.join(tmpdir(), "callme-projects-results-"));
const session = "f0f9c835-85e3-4aee-a171-7ba04e66b474";
const line = { id: "line-a", source: "self", startMs: 65_000, endMs: 66_000, text: "Решили отправить отчёт." };
const item = (overrides = {}) => ({ id: "4bd8c417-d4f6-4200-bf6b-89e674cdb7e2", type: "decision", text: "Отправить отчёт", evidenceIds: ["line-a"], status: "confirmed", author: "user", assignee: "Ирина", dueDate: "2026-10-30", ...overrides });

test("projects persist selection and keep contexts isolated", async () => {
  const root = await temporary();
  const projects = new ProjectStore(path.join(root, "projects"));
  const alpha = await projects.create({ name: "  Альфа  ", description: "Первый проект" });
  const beta = await projects.create({ name: "Бета", description: "Второй проект" });
  assert.equal(alpha.name, "Альфа");
  await projects.context(alpha.id).setGoal("Цель Альфы");
  await projects.context(beta.id).setGoal("Цель Беты");
  await projects.select(alpha.id);
  await projects.archive(alpha.id, true);
  const reloaded = new ProjectStore(path.join(root, "projects"));
  assert.equal((await reloaded.list()).find(project => project.id === alpha.id).archived, true);
  await reloaded.archive(alpha.id, false);
  assert.ok(!(await projects.get(alpha.id)).archived);
  assert.equal(await reloaded.selected(), alpha.id);
  assert.equal((await reloaded.get(alpha.id)).description, "Первый проект");
  assert.equal((await reloaded.context(alpha.id).load()).goal, "Цель Альфы");
  assert.equal((await reloaded.context(beta.id).load()).goal, "Цель Беты");
  await assert.rejects(reloaded.get("../outside"), /идентификатор/);
  await assert.rejects(reloaded.create({ name: " ", description: "" }), /данные/);
  await assert.rejects(reloaded.update(alpha.id, { name: "x".repeat(101), description: "" }), /данные/);
});

test("linked tasks are bidirectional local references that stop resolving when either meeting leaves its project", async t => {
  const dir = await temporary();
  const root = path.join(dir, "sessions");
  const projects = new ProjectStore(path.join(dir, "projects"));
  const meetings = new MeetingStore(root);
  const drafts = new TaskDraftStore(root);
  const journal = new Journal();
  t.after(async () => {
    await journal.close();
    await rm(dir, { recursive: true, force: true });
  });
  const names = new Map();
  async function create(name) {
    const project = await projects.create({ name, description: "" });
    names.set(project.id, project.name);
    const id = await journal.start(root);
    const task = item({ type: "task", text: "Task for " + name, evidenceIds: [] });
    const draft = item({ type: "task", status: "draft", id: session, evidenceIds: [] });
    await journal.append("session.started", { id, startedAt: "2026-10-25T10:00:00.000Z" });
    await journal.append("session.project", { id: project.id, name });
    await journal.append("results.edited", { sessionId: id, revision: 1, items: [task, draft] });
    await journal.close();
    return { projectId: project.id, sessionId: id, itemId: task.id };
  }
  const [a, b] = [await create("Alpha"), await create("Beta")].sort((a, b) => a.sessionId.localeCompare(b.sessionId));
  const overview = ref => meetings.projectOverview(ref.projectId, names);
  const task = async ref => (await overview(ref))[0];
  await journal.open(root, a.sessionId);
  const current = { id: a.sessionId, journal };
  await assert.rejects(linkTasks(root, a, { ...b, itemId: session }, true, current));
  await linkTasks(root, a, b, true, current);
  assert.equal((await task(b)).links[0].text, (await task(a)).text);
  assert.equal((await task(a)).links[0].sessionId, b.sessionId);
  await linkTasks(root, b, a, false, current);
  assert.deepEqual((await task(a)).links, []);
  await linkTasks(root, b, a, true, current);
  await setOverviewHandled(root, { ...b, revision: 1, handled: true }, current);
  await journal.append("note.edited", { text: "Still the same journal" });
  assert.equal((await meetings.load(a.sessionId)).note, "Still the same journal");
  await assert.rejects(moveMeeting(root, projects, a.sessionId, a.sessionId, a.projectId, null));
  await assert.rejects(moveMeeting(root, projects, a.sessionId, b.sessionId, null, a.projectId));
  const draft = { title: "Keep me", body: "Description", revision: 1, itemIds: [b.itemId], note: "" };
  const saved = drafts.save(b.sessionId, draft);
  await drafts.flush();
  await saved;
  const search = scope => meetings.search("TASK for", scope);
  assert.match((await search(b.projectId))[0].match, /^Task for /);
  await moveMeeting(root, projects, a.sessionId, b.sessionId, b.projectId, null);
  assert.deepEqual(await search(b.projectId), []);
  assert.deepEqual((await search(null)).map(hit => hit.id), [b.sessionId]);
  assert.deepEqual(await overview(b), []);
  assert.deepEqual((await task(a)).links, []);
  await moveMeeting(root, projects, a.sessionId, b.sessionId, null, b.projectId);
  assert.equal((await task(b)).handled, true);
  assert.deepEqual((await task(b)).links, []);
  assert.deepEqual(await drafts.read(b.sessionId), draft);
  await linkTasks(root, a, b, true, current);
  assert.equal(await deleteMeeting(root, b.sessionId, a.sessionId), "deleted");
  assert.deepEqual((await search()).map(hit => hit.id), [a.sessionId]);
  assert.deepEqual((await task(a)).links, []);
});

test("project metadata rejects malformed state and metadata instead of accepting it", async () => {
  const root = await temporary();
  const directory = path.join(root, "projects");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "state.json"), "not json");
  await assert.rejects(new ProjectStore(directory).selected(), /состояние/);
  const store = new ProjectStore(path.join(root, "valid"));
  const project = await store.create({ name: "Проект", description: "" });
  await writeFile(path.join(root, "valid", project.id, "project.json"), JSON.stringify({ id: project.id, name: "", description: "", createdAt: "bad", updatedAt: "bad" }));
  await assert.rejects(store.get(project.id), /Повреждены/);
});

test("project context refuses a linked context directory", async t => {
  const root = await temporary();
  const store = new ProjectStore(path.join(root, "projects"));
  const project = await store.create({ name: "Проект", description: "" });
  const outside = path.join(root, "outside");
  await mkdir(outside);
  try { await symlink(outside, path.join(root, "projects", project.id, "context"), "junction"); }
  catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) return t.skip("Windows does not permit test junctions in this environment");
    throw error;
  }
  await assert.rejects(store.context(project.id).load(), /Ссылка вместо папки/);
});

test("results validate revisions and generated items require existing evidence", () => {
  const current = validateResults({ sessionId: session, revision: 0, items: [] }, session, [line]);
  assert.equal(current.revision, 0);
  assert.throws(() => parseGeneratedResults(JSON.stringify({ summary: " ", items: [] }), [line]), /не составил/);
  assert.deepEqual(parseGeneratedResults(JSON.stringify({ summary: "Обсудили образование облаков; договорённостей не было.", items: [] }), [line]).items, []);
  assert.throws(() => validateResults({ sessionId: session, revision: 1.5, items: [] }, session, [line]), /итоги/);
  assert.throws(() => validateResults({ sessionId: session, revision: 1, items: [item({ evidenceIds: ["missing"] })] }, session, [line]), /ссылки/);
  assert.throws(() => parseGeneratedResults(JSON.stringify({ summary: "Итог", items: [{ type: "task", text: "Сделать", evidenceIds: ["missing"], assignee: "", dueDate: "" }] }), [line]), /ссылки/);
  const generated = parseGeneratedResults("```json\n" + JSON.stringify({ summary: "Итог", items: [{ type: "task", text: "Сделать", evidenceIds: ["line-a"], assignee: "", dueDate: "" }] }) + "\n```", [line]);
  assert.equal(generated.items[0].author, "assistant");
  assert.equal(generated.items[0].status, "draft");
  assert.match(generated.items[0].id, /^[0-9a-f-]{36}$/i);
});

test("generated merging preserves manual and rejected items and markdown exposes them", () => {
  const manual = item({ status: "rejected", author: "user" });
  const current = { sessionId: session, revision: 7, items: [manual] };
  const duplicate = { ...item({ id: "f2d9a96c-b8a4-4b80-9981-d063321090d4", status: "draft", author: "assistant", text: " отправить   отчёт " }) };
  const newItem = item({ id: "19819613-2adb-4267-8f52-a81861d517cb", type: "task", text: "Проверить цифры", status: "draft", author: "assistant" });
  const merged = mergeGeneratedResults(current, [duplicate, newItem]);
  assert.equal(merged.revision, 8);
  assert.deepEqual(merged.items, [manual, newItem]);
  const markdown = formatResultsMarkdown(merged, [line]);
  assert.match(markdown, /Отклонено/);
  assert.match(markdown, /01:05/);
  assert.match(markdown, /Проверить цифры/);
});

test("meeting journals load old sessions and enforce sequential validated result edits", async () => {
  const root = await temporary();
  const journal = new Journal();
  const id = await journal.start(root);
  await journal.append("session.started", { id, startedAt: "2026-10-25T10:00:00.000Z" });
  await journal.append("session.project", { id: null });
  await journal.append("transcript.final", line);
  await journal.append("results.edited", { sessionId: id, revision: 1, items: [item({ id: "a65b3e5b-0642-4b4f-b7ed-bfb2259c6512" })] });
  await journal.close();
  const loaded = await new MeetingStore(root).load(id);
  assert.equal(loaded.results.revision, 1);
  assert.equal(loaded.results.items.length, 1);

  const old = await journal.start(root);
  await journal.append("session.started", { id: old, startedAt: "2026-10-25T10:00:00.000Z" });
  await journal.close();
  assert.deepEqual((await new MeetingStore(root).load(old)).results, { sessionId: old, revision: 0, items: [] });

  const bad = await journal.start(root);
  await journal.append("session.started", { id: bad, startedAt: "2026-10-25T10:00:00.000Z" });
  await journal.append("results.edited", { sessionId: bad, revision: 2, items: [] });
  await journal.close();
  await assert.rejects(new MeetingStore(root).load(bad), /версия/);
});

test("recap completion survives reopening without changing confirmations or carrying over to edited work", async () => {
  const root = await temporary();
  const journal = new Journal();
  const id = await journal.start(root);
  const projectId = session;
  const current = { sessionId: "", revision: 0, items: [] };
  const task = item({ type: "task" });
  const question = item({ id: "19819613-2adb-4267-8f52-a81861d517cb", type: "question", text: "Когда?" });
  const change = { projectId, sessionId: id, itemId: task.id, revision: 1, handled: true };
  const read = async (view = "recap") => (await new MeetingStore(root).projectHistory(projectId, current, view)).items;
  await journal.append("session.started", { id, startedAt: "2026-10-25T10:00:00.000Z" });
  await journal.append("session.project", { id: projectId, name: "Alpha" });
  await journal.append("transcript.final", line);
  await journal.append("results.edited", { sessionId: id, revision: 1, items: [task, question] });
  await journal.close();

  await assert.rejects(setRecapHandled(root, id, current, { ...change, projectId: id }));
  assert.deepEqual((await read()).map(entry => entry.handled), [false, false]);
  await setRecapHandled(root, projectId, current, change);
  await setRecapHandled(root, projectId, current, { ...change, itemId: question.id });
  assert.deepEqual((await read()).map(entry => entry.handled), [true, true]);
  assert.deepEqual(await read("assistant"), []);
  assert.deepEqual((await new MeetingStore(root).load(id)).results.items, [task, question]);

  await journal.open(root, id);
  await journal.append("results.edited", { sessionId: id, revision: 2, items: [{ ...task, text: "Исправить отчёт" }, question] });
  await journal.close();
  await assert.rejects(setRecapHandled(root, projectId, current, change));
  assert.deepEqual((await read()).map(entry => entry.handled), [false, true]);
  assert.deepEqual((await read("assistant")).map(entry => entry.text), ["Исправить отчёт"]);
  await setRecapHandled(root, projectId, current, { ...change, itemId: question.id, revision: 2, handled: false });
  assert.equal((await read())[1].handled, false);

  assert.equal(await deleteMeeting(root, id, undefined), "deleted");
  assert.deepEqual(await read(), []);
  assert.deepEqual(await read("assistant"), []);
  await rmdir(root);
});
