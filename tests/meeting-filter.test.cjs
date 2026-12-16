const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

async function loadFilter() {
  const filename = path.join(root, "src", "renderer", "meeting-filter.ts");
  const source = await readFile(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports });
  return module.exports.filterMeetings;
}

const meetings = [
  { id: "en", title: "Quarterly Planning", projectId: "alpha", projectName: "Acme Web", startedAt: "2026-01-01", interrupted: false },
  { id: "ru", title: "Планирование релиза", projectId: "beta", projectName: "Мобильное приложение", startedAt: "2026-01-02", interrupted: false },
  { id: "missing-project", title: "Personal notes", projectId: "alpha", startedAt: "2026-01-03", interrupted: false }
];

test("matches meeting titles and project names case-insensitively in English and Russian", async () => {
  const filterMeetings = await loadFilter();
  assert.deepEqual(filterMeetings(meetings, { query: "  QUARTERLY ", allProjects: true }).map(item => item.id), ["en"]);
  assert.deepEqual(filterMeetings(meetings, { query: "МОБИЛЬНОЕ", allProjects: true }).map(item => item.id), ["ru"]);
  assert.deepEqual(filterMeetings(meetings, { query: "acme web", allProjects: true }).map(item => item.id), ["en"]);
});

test("handles missing project names and empty queries without changing order", async () => {
  const filterMeetings = await loadFilter();
  assert.deepEqual(filterMeetings(meetings, { query: "personal", allProjects: true }).map(item => item.id), ["missing-project"]);
  assert.deepEqual(filterMeetings(meetings, { query: "   ", allProjects: true }).map(item => item.id), ["en", "ru", "missing-project"]);
});

test("combines text matching with the selected project scope without broadening it", async () => {
  const filterMeetings = await loadFilter();
  assert.deepEqual(filterMeetings(meetings, { query: "planning", projectId: "alpha", allProjects: false }).map(item => item.id), ["en"]);
  assert.deepEqual(filterMeetings(meetings, { query: "mobile", projectId: "alpha", allProjects: false }).map(item => item.id), []);
  assert.deepEqual(filterMeetings(meetings, { query: "mobile", projectId: "alpha", allProjects: true }).map(item => item.id), ["ru"]);
});

test("the meetings dialog clears its text query on each open while preserving project scope", async () => {
  const source = await readFile(path.join(root, "src", "renderer", "Meetings.tsx"), "utf8");
  assert.match(source, /const open = async \(\) => \{\s*setSearchQuery\("\);[^\n]*\n\s*dialog\.current\?\.showModal/);
  assert.match(source, /const \[allProjects, setAllProjects\] = useState\(false\)/);
  assert.match(source, /const \[searchQuery, setSearchQuery\] = useState\(" "\)/.source.replaceAll('" "', '""'));
});
