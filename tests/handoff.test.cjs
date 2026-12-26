const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp } = require('./temporary.cjs');
const { readFile, readdir, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createCodexHandoff, openCodexTask, saveTaskBundle } = require('../dist-electron/handoff');
const { taskTitle } = require('../dist-electron/task-handoff');
const { hasTaskTitleCollision } = require('../dist-electron/task-title-collision');
const { Journal } = require('../dist-electron/journal');

test('Codex draft URL carries owned bundle path, with complete recording data in files', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'callme-handoff-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const lineId = 'a47c03bc-47de-4b27-89c8-03ea4630a2f7';
  const snapshot = {
    meeting: { id: 'f2ac50b5-b5b9-48e5-9471-c29dd5af3b48', startedAt: '2026-10-26T10:00:00Z', note: 'PRIVATE_NOTE', lines: [{ id: lineId, source: 'remote', startMs: 1200, endMs: 3000, text: 'PRIVATE_TRANSCRIPT' }] },
    messages: [{ id: 'answer', role: 'assistant', text: 'PRIVATE_SYNOPSIS', state: 'done', kind: 'summary', createdAt: 1 }],
    results: { sessionId: 'f2ac50b5-b5b9-48e5-9471-c29dd5af3b48', revision: 1, items: [{ id: '21df10f1-ddd6-4de3-83df-ced8674fd271', type: 'task', text: 'PRIVATE_TASK', evidenceIds: [lineId], status: 'draft', author: 'assistant', assignee: '', dueDate: '' }] },
    project: null, context: 'docs/brief.md\nPRIVATE_CONTEXT_TAIL'
  };
  const request = { sessionId: snapshot.meeting.id, destination: 'new', locale: 'ru', title: 'Права доступа / CON: <> ..\\проверка' };
  let url;
  const launch = async value => { url = new URL(value); };
  await createCodexHandoff(root, snapshot, request, launch, assert.fail);
  assert.equal(url.protocol, 'codex:'); assert.equal(url.hostname, 'new');
  const directory = url.searchParams.get('path');
  assert.equal(path.dirname(directory), path.join(root, 'handoffs'));
  assert.match(path.basename(directory), /^Встреча — Права доступа CON проверка/);
  assert.ok(url.searchParams.get('prompt').includes('meeting.md'));
  assert.ok(url.href.length < 2000);
  assert.ok(!url.href.includes('PRIVATE_'));
  assert.deepEqual((await readdir(directory)).sort(), ['context.md', 'meeting.md']);
  const body = await readFile(path.join(directory, 'meeting.md'), 'utf8');
  for (const value of ['PRIVATE_NOTE', 'PRIVATE_TRANSCRIPT', 'PRIVATE_SYNOPSIS', 'PRIVATE_TASK', lineId]) assert.ok(body.includes(value), value);
  assert.ok((await readFile(path.join(directory, 'context.md'), 'utf8')).includes('PRIVATE_CONTEXT_TAIL'));
  let copied;
  const second = await createCodexHandoff(root, snapshot, { ...request, destination: 'existing' }, assert.fail, text => { copied = text; });
  assert.notEqual(second.directory, directory);
  assert.equal(copied, second.prompt);
  assert(copied.includes(second.directory) && copied.includes('context.md') && !copied.includes('PRIVATE_'));
  const previous = await readdir(path.dirname(directory));
  await assert.rejects(() => createCodexHandoff(root, snapshot, request, async () => { throw Error('app unavailable'); }, assert.fail), /unavailable/);
  assert.deepEqual(await readdir(path.dirname(directory)), previous, 'A failed launch must not leave new meeting copies behind');
});

test('task attachments stay paired with timestamps and screen clips never enter Codex folders', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lazycall-task-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const task = '# Review access\n\nPRIVATE_BODY';
  const later = { atMs: 4_440_000, bytes: Buffer.from([255, 216, 255, 128, 255, 217]) };
  const earlier = { atMs: 12_000, bytes: Buffer.from([255, 216, 255, 0, 255, 217]) };
  const clip = { atMs: 16_000, clipMs: 2_500, bytes: Buffer.from('local-clip') };
  const local = await saveTaskBundle(root, task, 'en', [later, earlier, clip]);
  assert.equal(path.dirname(local), root);
  const markdown = await readFile(path.join(local, 'task.md'), 'utf8');
  assert.ok(markdown.startsWith(task));
  assert.match(markdown, /00:12\]\(frame-01\.jpg\).*00:16–00:18.*\]\(clip-01\.webm\).*74:00\]\(frame-02\.jpg\)/s);
  assert.deepEqual(await readFile(path.join(local, 'clip-01.webm')), clip.bytes);
  assert.deepEqual(await readFile(path.join(local, 'frame-01.jpg')), earlier.bytes);
  assert.deepEqual(await readFile(path.join(local, 'frame-02.jpg')), later.bytes);

  let url;
  const draft = await openCodexTask(root, task, 'en', async value => { url = new URL(value); }, [later]);
  assert.equal(url.searchParams.get('path'), draft);
  assert.ok(!url.href.includes('PRIVATE_BODY'));
  assert.match(url.searchParams.get('prompt'), /frame-01\.jpg/);
  assert.deepEqual((await readdir(draft)).sort(), ['frame-01.jpg', 'task.md']);
  assert.deepEqual(await readFile(path.join(draft, 'frame-01.jpg')), later.bytes);
  await assert.rejects(() => openCodexTask(root, task, 'en', assert.fail, [later, clip]), /Клипы/);
  await assert.rejects(() => openCodexTask(root, task, 'en', async () => { throw Error('launch failed'); }, [earlier]), /launch failed/);
  assert.deepEqual(await readdir(path.dirname(draft)), [path.basename(draft)]);
});

test('same-day titles use explicit goals, never note-derived names from history', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lazycall-title-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const journal = new Journal();
  const id = await journal.start(root);
  const startedAt = new Date(2026, 11, 25, 10, 30).toISOString();
  const current = { id: 'f2ac50b5-b5b9-48e5-9471-c29dd5af3b48', startedAt, goal: 'Access rules' };
  try {
    await journal.append('session.started', { id, startedAt: new Date(2026, 11, 25, 9).toISOString(), mode: 'live' });
    await journal.append('note.edited', { text: current.goal });
    assert.equal(await hasTaskTitleCollision(root, current, 'en'), false);
    await journal.append('context.goal', { goal: 'Access rules.' });
  } finally { await journal.close(); }
  const same = await hasTaskTitleCollision(root, current, 'en');
  assert.equal(taskTitle(undefined, current.goal, startedAt, 'en', same), 'Access rules (25 December, 10:30)');
  assert.equal(await hasTaskTitleCollision(root, { ...current, startedAt: new Date(2026, 11, 26, 10).toISOString() }, 'en'), false);
  assert.equal(taskTitle('Поиск', 'Поиск — Права', startedAt, 'ru'), 'Поиск — Права (25 декабря)');
  assert.equal(taskTitle(undefined, '   ', startedAt, 'en'), 'Meeting (25 December)');
  const topic = 'A'.repeat(98) + '🪐';
  assert.equal(taskTitle('検索', topic + ' extra', startedAt, 'en'), '検索 — ' + topic + '… (25 December)');
});
