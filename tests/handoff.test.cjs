const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp } = require('./temporary.cjs');
const { readFile, readdir, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createCodexHandoff } = require('../dist-electron/handoff');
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
