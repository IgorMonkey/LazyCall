const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, readdir, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { WeeklyReport, weeklyAvailable } = require('../dist-electron/weekly-report');

test('only an opted-in release profile can create a report, and opting out drains pending writes', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lazycall-weekly-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const save = async () => {};
  for (const flags of [[false, false, false, {}], [true, true, false, {}], [true, false, true, {}],
    [true, false, false, { CI: 'true' }], [true, false, false, { CALLME_TEST_DATA: 'fixture' }]]) {
    const excluded = new WeeklyReport(root, weeklyAvailable(...flags));
    await excluded.launch(true);
    assert.equal(excluded.snapshot().payload, null);
  }
  const report = new WeeklyReport(root, weeklyAvailable(true, false, false, {}));
  await report.launch(false);
  report.record('saved', 'before-consent');
  await assert.rejects(report.consent(true, async () => { throw Error('failed to save'); }));
  assert.equal(report.snapshot().payload, null);
  assert.deepEqual(await readdir(root), []);
  await report.consent(true, save);
  report.record('exported', 'before-consent');
  assert.equal(report.snapshot().payload.taskExported, false);
  report.record('saved', 'after-consent');
  report.record('reviewed', 'after-consent');
  assert.equal(report.snapshot().payload.reviewed, true);
  await report.consent(false, save);
  report.record('exported', 'after-consent');
  assert.equal(report.snapshot().payload, null);
  assert.deepEqual(await readdir(root), []);
});

test('the preview deduplicates across restarts, correlates only this week’s meetings and excludes local keys', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'lazycall-weekly-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  let date = new Date('2027-01-03T23:59:59Z');
  const report = new WeeklyReport(root, true, () => date);
  await report.consent(true, async () => {});
  report.record('saved', 'synthetic-session');
  report.record('reviewed', 'older-session');
  await report.flush();
  assert.deepEqual(report.snapshot().payload, {
    weekOf: '2026-12-28', launched: false, savedMeeting: true, secondMeeting: false, reviewed: false, taskExported: false
  });
  assert.doesNotMatch(await readFile(path.join(root, 'weekly-report.json'), 'utf8'), /synthetic-session|older-session|23:59/);
  const reopened = new WeeklyReport(root, true, () => date);
  await reopened.launch(true);
  reopened.record('saved', 'synthetic-session');
  assert.equal(reopened.snapshot().payload.secondMeeting, false);
  reopened.record('saved', 'another-session');
  reopened.record('exported', 'synthetic-session');
  reopened.record('exported', 'synthetic-session');
  assert.deepEqual(reopened.snapshot().payload, {
    weekOf: '2026-12-28', launched: true, savedMeeting: true, secondMeeting: true, reviewed: true, taskExported: true
  });
  date = new Date('2027-01-04T00:00:00Z');
  reopened.record('exported', 'another-session');
  assert.deepEqual(reopened.snapshot().payload, {
    weekOf: '2027-01-04', launched: false, savedMeeting: false, secondMeeting: false, reviewed: false, taskExported: false
  });
  await reopened.flush();
});
