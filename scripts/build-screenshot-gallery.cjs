// Builds a local, synthetic-only review gallery.  It invokes fixture checks only;
// it never opens saved meetings, replay/audit data, a microphone, or a provider.
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const results = path.join(root, 'test-results');
const docsOutput = path.join(root, 'docs', 'screenshots');
const reviewOutput = path.join(root, 'release', 'maintainer-review', 'full-gallery');
const { version } = require('../package.json');
const showcaseOnly = process.argv.includes('--readme-showcase');

const checks = [
  ['check-ui.cjs'],
  ['check-interactions.cjs'],
  ['check-compact-ui.cjs'],
  ['check-compact-ui.cjs', '--readme-compact'],
  ['check-assistant-ui.cjs', '--palette'],
  ['check-assistant-ui.cjs', '--onboarding'],
  ['check-assistant-ui.cjs', '--locales'],
  ['check-assistant-ui.cjs', '--header'],
  ['check-assistant-ui.cjs', '--spacing'],
  ['check-assistant-ui.cjs', '--transcript-follow'],
  ['check-assistant-ui.cjs', '--transcript-edit'],
  ['check-assistant-ui.cjs', '--codex-handoff'],
  ['check-assistant-ui.cjs', '--workflow-ui'],
  ['check-assistant-ui.cjs', '--project-context'],
  ['check-assistant-ui.cjs', '--gallery-extra'],
  ['check-assistant-ui.cjs', '--data-controls'],
  ['check-assistant-ui.cjs', '--capture-recovery'],
  ['check-assistant-ui.cjs', '--speech-models'],
  ['check-assistant-ui.cjs', '--readme-hero'],
  ['check-assistant-ui.cjs', '--readme-context'],
  ['check-assistant-ui.cjs', '--readme-onboarding'],
  ['check-assistant-ui.cjs', '--theme'],
  ['check-assistant-ui.cjs']
];
const showcaseChecks = [
  ['check-assistant-ui.cjs', '--readme-hero'],
  ['check-assistant-ui.cjs', '--readme-context'],
  ['check-assistant-ui.cjs', '--readme-onboarding'],
  ['check-compact-ui.cjs', '--readme-compact']
];

// Compare the same conversation across all layouts before changing language or theme.
const layouts = [
  ['main', 'Ответы в ленте', 'Inline replies'],
  ['pinned', 'Ответ сбоку', 'Reply sidebar'],
  ['split', 'Две панели', 'Split view']
];
const comparisons = [
  ['ru-dark', 'Русский — тёмная тема'], ['ru-light', 'Русский — светлая тема'],
  ['en-dark', 'English — dark theme'], ['en-light', 'English — light theme']
].flatMap(([variant, group]) => layouts.map(([name, ru, en]) => [
  `readme-${name}-${variant}.png`, group, variant.startsWith('ru') ? ru : en
]));

const screens = [
  ...comparisons,
  ['side-waiting-ru.png', 'Reply sidebar', 'Ожидание ответа'],
  ['side-error-ru.png', 'Reply sidebar', 'Ошибка помощника'],
  ['side-paused-ru.png', 'Reply sidebar', 'Запись на паузе'],
  ['side-wide-en.png', 'Reply sidebar', 'Side by side at 1176 px'],
  ['side-narrow-en.png', 'Reply sidebar', 'Stacked at 904 px'],
  ['callme-idle.png', 'Split view', 'Before the call'],
  ['callme-small.png', 'Split view', 'Meeting window selected at minimum size'],
  ['callme-live.png', 'Live', 'Live recording'],
  ['assistant-main-done-v8.png', 'Done', 'Saved meeting with transcript, assistant reply, and outcomes'],
  ['assistant-main-done-small-v8.png', 'Done', 'Saved meeting at minimum size'],
  ...['en', 'ru'].flatMap(locale => ['light', 'dark'].map(theme => [
    'readme-recap-' + locale + '-' + theme + '.png', 'README project recap', locale + ' ' + theme + ' confirmed items with a source quote'
  ])),
  ['readme-context-en-light.png', 'README context', 'English light synthetic project folder and overview'],
  ['readme-context-en-dark.png', 'README context', 'English dark synthetic project folder and overview'],
  ['readme-context-ru-light.png', 'README context', 'Russian light synthetic project folder and overview'],
  ['readme-context-ru-dark.png', 'README context', 'Russian dark synthetic project folder and overview'],
  ['assistant-live-target-v8.png', 'Live', 'Split view with a question ready for a suggestion'],
  ['assistant-project-reading.png', 'Assistant streaming', 'Assistant reads connected project context'],
  ['results-noauth-dark-904.png', 'Assistant disconnected', 'Assistant unavailable until Codex sign-in'],
  ['callme-materials-small.png', 'Materials', 'Meeting goal and screen at minimum size'],
  ['callme-materials-live.png', 'Materials', 'Synthetic window preview during recording'],
  ['repository-empty-light.png', 'Materials — no folder', 'Optional project folder before it is connected'],
  ['repository-analysis-reading.png', 'Materials — progress', 'Project overview progress'],
  ['repository-connected-light.png', 'Materials — overview', 'Connected repository overview'],
  ['repository-analysis-timeout.png', 'Materials — error', 'Recoverable project overview timeout'],
  ['assistant-projects-list-v7.png', 'Projects', 'Project list'],
  ['assistant-projects-form-v7.png', 'Projects', 'New project form'],
  ['gallery-new-meeting.png', 'Preparation', 'New meeting before window selection'],
  ['gallery-prep-example.png', 'Preparation', 'Example task with a source quote, without recording'],
  ['gallery-audio-check.png', 'Preparation', 'Optional two-channel audio check before starting'],
  ['gallery-project-search.png', 'Projects', 'Find a meeting by a phrase from the call'],
  ['gallery-capture-menu.png', 'Live', 'Capture a clip or series, or enable instant replay'],
  ['gallery-web-question.png', 'Live', 'Allow web search for one question'],
  ['gallery-project-meetings.png', 'Projects', 'Browse another project without switching'],
  ['gallery-project-overview.png', 'Projects', 'Project results and a linked task'],
  ['gallery-project-move.png', 'Projects', 'Move a meeting and its draft'],
  ['gallery-projects-edit.png', 'Projects', 'Edit project form'],
  ['gallery-meetings-list.png', 'Meetings', 'Saved meetings list'],
  ['gallery-meetings-long-light.png', 'Meetings', 'Long history with a persistent title in the light theme'],
  ['gallery-meetings-long-dark.png', 'Meetings', 'Long history with a persistent title at minimum width in the dark theme'],
  ['gallery-meetings-empty.png', 'Meetings', 'Empty saved-meetings state'],
  ['callme-transcript.png', 'Transcript', 'Saved transcript'],
  ['transcript-correction-dialog.png', 'Transcript', 'Editing a transcript line'],
  ['transcript-stale-results.png', 'Transcript', 'Reviewing results after correcting a line'],
  ...['ru', 'en'].flatMap(locale => ['dark', 'light'].flatMap(theme => [
    ['readme-review-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Выбор договорённостей' : 'Select agreements'],
    ['readme-frames-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Серия кадров с репликой' : 'Screen share with a nearby quote'],
    ['readme-capture-' + locale + '-' + theme + '.png', 'Meeting materials', locale === 'ru' ? 'Захват выбранного окна' : 'Capture controls for the selected window'],
    ['readme-area-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Область снимка для задачи' : 'Selecting part of a screenshot for a task'],
    ['readme-clip-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Падение теста в записи экрана' : 'Reviewing a test failure in a clip'],
    ['readme-markup-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Разметка стоп-кадра' : 'Annotating a still frame'],
    ['readme-analysis-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Проверка области перед отправкой' : 'Reviewing the crop before sharing'],
    ['readme-task-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Черновик задачи' : 'Task draft'],
    ['readme-handoff-' + locale + '-' + theme + '.png', 'After the meeting', locale === 'ru' ? 'Задача и запрос для Codex' : 'Task and Codex prompt']
  ])),
  ['review-generating.png', 'After the meeting', 'Preparing results'],
  ['codex-existing-en-light.png', 'Handoff', 'Continue in a project chat'],
  ['codex-handoff-dark.png', 'Handoff', 'Codex desktop handoff options'],
  ['assistant-results-v7.png', 'Outcomes', 'Generated decisions, tasks, and questions'],
  ['results-generated-dark-904.png', 'Outcomes', 'Draft decision at minimum width'],
  ['readme-results-en-light.png', 'README outcomes', 'English light synthetic decisions, task, and question'],
  ['readme-results-en-dark.png', 'README outcomes', 'English dark synthetic decisions, task, and question'],
  ['readme-results-ru-light.png', 'README outcomes', 'Russian light synthetic decisions, task, and question'],
  ['readme-results-ru-dark.png', 'README outcomes', 'Russian dark synthetic decisions, task, and question'],
  ['results-empty-light-1264.png', 'Outcomes', 'Empty outcomes state'],
  ['gallery-results-empty-manual.png', 'Outcomes', 'Manual outcome entry without a transcript'],
  ['assistant-settings-v8.png', 'Settings', 'Codex and assistant settings'],
  ['gallery-settings-recording.png', 'Settings', 'Recording settings'],
  ...['ru', 'en'].flatMap(locale => ['light', 'dark'].flatMap(theme => [
    [`gallery-api-${locale}-${theme}.png`, 'Settings', 'Text-only API on a local server — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-storage-${locale}-${theme}.png`, 'Settings', 'Meeting storage and folder access — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-weekly-${locale}-${theme}.png`, 'Settings', 'Local weekly report preview — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-diagnostics-${locale}-${theme}.png`, 'Settings', 'Support report preview — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-interrupted-${locale}-${theme}.png`, 'Recovery', 'Reopen an interrupted meeting — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-delay-${locale}-${theme}.png`, 'Transcript', 'Oldest pending phrase — ' + locale.toUpperCase() + ' ' + theme],
    [`capture-recovery-${locale}-${theme}.png`, 'Recovery', 'Check sources after interruption — ' + locale.toUpperCase() + ' ' + theme],
    [`gallery-speech-${locale}-${theme}.png`, 'Settings', 'Local speech models — ' + locale.toUpperCase() + ' ' + theme],
  ])),
  ['gallery-settings-data.png', 'Settings', 'Stored meetings and local integration settings'],
  ['gallery-settings-appearance.png', 'Settings', 'Appearance and assistant layout'],
  ['theme-dark-settings-1264.png', 'Settings', 'Assistant layout preview in the dark theme'],
  ['theme-light-dropdown-1264.png', 'Settings', 'Theme picker'],
  ['assistant-settings-small.png', 'Settings', 'Assistant settings at minimum size'],
  ['gallery-settings-updates-unconfigured.png', 'Updates', 'Update channel unavailable'],
  ['gallery-settings-updates-progress.png', 'Updates', 'Update download progress fixture'],
  ['gallery-settings-updates-error.png', 'Updates', 'Retryable update error fixture'],
  ['settings-spacing-appearance-1264.png', 'Settings', 'Appearance, compact window, and shortcuts'],
  ['review-en-codex-missing.png', 'Codex runtime', 'English: Codex not found'],
  ['review-en-codex-found.png', 'Codex runtime', 'English: installed Codex found'],
  ['review-en-updates-unconfigured.png', 'Updates', 'Update channel unavailable'],
  ['review-en-update-progress-demo.png', 'Updates', 'Update download progress fixture'],
  ['review-en-update-ready-demo.png', 'Updates', 'Update ready-to-install fixture'],
  ['review-onboarding-ru-light-step1.png', 'Onboarding', 'Russian onboarding, step 1'],
  ['review-onboarding-ru-light-step2.png', 'Onboarding', 'Russian onboarding, step 2'],
  ['review-onboarding-ru-light-step3.png', 'Onboarding', 'Russian onboarding, step 3'],
  ['review-onboarding-en-dark-step1-904.png', 'Onboarding', 'English dark onboarding, step 1'],
  ['review-onboarding-en-dark-step2-motion-904.png', 'Onboarding', 'English dark onboarding, step 2'],
  ['review-onboarding-en-dark-step3-904.png', 'Onboarding', 'English dark onboarding, step 3'],
  ['compact-live.png', 'Compact', 'Live compact reply target'],
  ['readme-compact-en-light.png', 'README compact', 'English light synthetic access-check reply'],
  ['readme-compact-en-dark.png', 'README compact', 'English dark synthetic access-check reply'],
  ['readme-compact-ru-light.png', 'README compact', 'Russian light synthetic access-check reply'],
  ['readme-compact-ru-dark.png', 'README compact', 'Russian dark synthetic access-check reply'],
  ['readme-onboarding-en-light.png', 'README onboarding', 'English light onboarding, step 3'],
  ['readme-onboarding-en-dark.png', 'README onboarding', 'English dark onboarding, step 3'],
  ['readme-onboarding-ru-light.png', 'README onboarding', 'Russian light onboarding, step 3'],
  ['readme-onboarding-ru-dark.png', 'README onboarding', 'Russian dark onboarding, step 3'],
  ['compact-project-reading.png', 'Compact', 'Compact project-reading progress'],
  ['compact-dark-error.png', 'Compact', 'Dark compact error and retry'],
  ['compact-narrow.png', 'Compact', 'Compact window at minimum width'],
  ['header-ru-light-640.png', 'Responsive header', 'Russian light header at 640 px'],
  ['header-en-dark-640.png', 'Responsive header', 'English dark header at 640 px'],
  ['header-ru-light-900.png', 'Responsive header', 'Russian header and More menu at 900 px'],
  ['review-palette-light-main.png', 'Theme', 'Light theme'],
  ['review-palette-dark-main.png', 'Theme', 'Dark theme'],
  ['review-en-light-main.png', 'Locale', 'English main interface'],
  ['review-ru-light-main.png', 'Locale', 'Russian main interface']
];
const heroAliases = [
  ['readme-main-en-light.png', 'main-light.png'],
  ['readme-main-en-dark.png', 'main-dark.png']
];
const publicScreens = new Set([
  'assistant-main-done-v8.png', 'assistant-live-target-v8.png', 'assistant-results-v7.png',
  ...comparisons.map(([file]) => file),
  ...screens.filter(([file]) => /^gallery-(api|storage|weekly)-/.test(file)).map(([file]) => file),
  ...screens.filter(([file]) => /^(capture-recovery|gallery-(diagnostics|interrupted|delay|speech))-(en|ru)-dark/.test(file)).map(([file]) => file),
  ...screens.filter(([file]) => /^readme-(review|capture|frames|area|clip|markup|analysis|task|handoff)-/.test(file)).map(([file]) => file),
  'readme-recap-en-light.png', 'readme-recap-en-dark.png', 'readme-recap-ru-light.png', 'readme-recap-ru-dark.png',
  'readme-context-en-light.png', 'readme-context-en-dark.png', 'readme-context-ru-light.png', 'readme-context-ru-dark.png',
  'readme-results-en-light.png', 'readme-results-en-dark.png', 'readme-results-ru-light.png', 'readme-results-ru-dark.png',
  'readme-compact-en-light.png', 'readme-compact-en-dark.png', 'readme-compact-ru-light.png', 'readme-compact-ru-dark.png',
  'readme-onboarding-en-light.png', 'readme-onboarding-en-dark.png', 'readme-onboarding-ru-light.png', 'readme-onboarding-ru-dark.png',
  'repository-connected-light.png', 'repository-analysis-reading.png', 'assistant-settings-v8.png',
  'review-onboarding-en-dark-step3-904.png', 'review-onboarding-ru-light-step3.png',
  'compact-live.png', 'compact-dark-error.png', 'header-ru-light-640.png'
]);

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
async function copy(source, target) { await fs.mkdir(path.dirname(target), { recursive: true }); await fs.copyFile(source, target); }

async function validateGallery(target) {
  const canonicalRoot = await fs.realpath(root);
  const expected = path.join(canonicalRoot, path.relative(root, target));
  if (path.relative(canonicalRoot, expected).startsWith('..') || expected === canonicalRoot) throw new Error('Gallery output must stay in the workspace');
  let ancestor = target;
  for (;;) {
    try {
      const resolved = await fs.realpath(ancestor);
      if (resolved.toLowerCase() !== path.join(canonicalRoot, path.relative(root, ancestor)).toLowerCase()) throw new Error('Gallery output cannot follow a redirected path');
      break;
    } catch (error) { if (error.code !== 'ENOENT') throw error; ancestor = path.dirname(ancestor); }
  }
}

async function refreshScreenshotReferences() {
  const pages = ['README.md', 'README.ru.md', 'docs/SCREENSHOTS.md', 'docs/SCREENSHOTS.ru.md'];
  const pattern = /((?:docs\/)?screenshots\/[a-z0-9-]+\.png)(?:\?v=[a-f0-9]+)?/g;
  for (const file of pages) {
    const source = await fs.readFile(path.join(root, file), 'utf8');
    const versions = new Map();
    for (const [, reference] of source.matchAll(pattern)) {
      const data = await fs.readFile(path.resolve(root, path.dirname(file), reference));
      versions.set(reference, createHash('sha256').update(data).digest('hex').slice(0, 12));
    }
    const updated = source.replace(pattern, (_, reference) => `${reference}?v=${versions.get(reference)}`);
    if (updated !== source) await fs.writeFile(path.join(root, file), updated);
  }
}

function renderGallery(manifest, generatedAt) {
  const grouped = new Map();
  for (const screen of manifest) {
    if (!grouped.has(screen.group)) grouped.set(screen.group, []);
    grouped.get(screen.group).push(screen);
  }
  const comparisonGroups = new Set(comparisons.map(([, group]) => group));
  const sections = [...grouped].map(([group, items]) => {
    const compare = comparisonGroups.has(group);
    const cards = items.map(({ file, title, sha256 }) => {
      const url = `screens/${encodeURIComponent(file)}?v=${encodeURIComponent(sha256.slice(0, 12))}`;
      return `<figure><a href="${url}"><img src="${url}" alt="${escape(title)}" loading="lazy"></a>
        <figcaption>${escape(title)}<small>${escape(file)}</small></figcaption></figure>`;
    });
    return `<section><h2>${escape(group)}</h2><div class="grid${compare ? ' compare' : ''}">${cards.join('\n')}</div></section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>LazyCall — synthetic UI gallery</title>
<style>
body{margin:0;background:#13161c;color:#f1f3f6;font:16px/1.5 system-ui}
main{max-width:1320px;margin:auto;padding:24px clamp(12px,3vw,32px)}
h1,h2,p{margin:0}h1{font-size:1.75rem}h2{font-size:1.2rem;margin:32px 0 12px}
p{color:#b8c0ca;margin-top:8px;max-width:85ch}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px}
.compare{grid-template-columns:repeat(3,minmax(0,1fr))}
@media(max-width:900px){.compare{grid-template-columns:1fr}}
figure{display:flex;flex-direction:column;margin:0;border-radius:12px;background:#1d222b;overflow-wrap:anywhere}
a{display:block;border-radius:12px 12px 0 0}a:focus-visible{outline:2px solid #ff9484;outline-offset:3px}
img{width:100%;height:auto;display:block;border-radius:inherit}
figcaption{margin-top:auto;padding:10px 14px;font-weight:650}small{display:block;color:#aab3bf;font-weight:400}
</style></head>
<body><main>
<h1>LazyCall — UI gallery</h1>
<small>${manifest.length} screenshots · ${showcaseOnly ? 'README refresh' : 'Full refresh'} · <time datetime="${generatedAt}">${generatedAt.slice(0, 16).replace('T', ' ')} UTC</time></small>
<p lang="ru">Сравните три режима на примере одной встречи. В режимах «Ответы в ленте» и «Ответ сбоку» у вопросов и заметок одно поле ввода, в режиме «Две панели» — два. Нажмите на снимок, чтобы увеличить.</p>
<p>Compare the same meeting in three layouts. “Inline replies” and “Reply sidebar” share one input for questions and notes. Split view keeps them separate. Open a screenshot for full size.</p>
<p>All captures use synthetic fixtures. No real meetings, repositories, accounts or provider responses are shown.</p>
${sections.join('\n')}
</main></body></html>`;
}

(async () => {
  if (process.argv.includes('--refresh-references')) {
    await refreshScreenshotReferences();
    console.log('Screenshot URLs now include their content hashes.');
    return;
  }
  const activeChecks = showcaseOnly ? showcaseChecks : checks;
  const activeScreens = showcaseOnly ? screens.filter(([file]) => file.startsWith('readme-') || file.startsWith('side-')) : screens;
  const started = Date.now();
  for (const [script, ...args] of activeChecks) {
    console.log(`fixture capture: ${script} ${args.join(' ')}`);
    execFileSync(process.execPath, [path.join(root, 'scripts', script), ...args], { cwd: root, stdio: 'inherit', env: { ...process.env, CALLME_UI_DIST: process.env.CALLME_UI_DIST || path.join(root, 'dist') } });
  }
  // A stale fixture must fail the run before any existing gallery files are replaced.
  for (const [file] of activeScreens) {
    if ((await fs.stat(path.join(results, file))).mtimeMs < started) throw new Error(`Fixture did not refresh ${file}`);
  }
  // Refresh only files owned by this manifest. Preserve other captures.
  await validateGallery(docsOutput);
  await validateGallery(reviewOutput);
  await validateGallery(path.join(reviewOutput, 'screens'));
  await fs.mkdir(docsOutput, { recursive: true });
  await fs.mkdir(path.join(reviewOutput, 'screens'), { recursive: true });
  const captures = new Map();
  if (showcaseOnly) {
    try {
      const prior = JSON.parse(await fs.readFile(path.join(reviewOutput, 'index.json'), 'utf8'));
      for (const item of prior.screens ?? []) captures.set(item.file, item);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  for (const [file, group, title] of activeScreens) {
    const source = path.join(results, file);
    const data = await fs.readFile(source);
    const digest = createHash('sha256').update(data).digest('hex');
    if (publicScreens.has(file)) await copy(source, path.join(docsOutput, file));
    await copy(source, path.join(reviewOutput, 'screens', file));
    captures.set(file, { file, group, title, bytes: data.length, sha256: digest, fixture: true });
  }
  for (const [sourceFile, alias] of heroAliases) {
    await copy(path.join(results, sourceFile), path.join(docsOutput, alias));
    await copy(path.join(results, sourceFile), path.join(reviewOutput, 'screens', alias));
  }
  await refreshScreenshotReferences();
  const manifest = screens.map(([file]) => captures.get(file)).filter(Boolean);
  const generatedAt = new Date().toISOString();
  await fs.writeFile(path.join(reviewOutput, 'index.html'), renderGallery(manifest, generatedAt), 'utf8');
  await fs.writeFile(path.join(reviewOutput, 'index.json'), JSON.stringify({ version, generatedAt, showcaseOnly, syntheticOnly: true, generatedBy: 'scripts/build-screenshot-gallery.cjs', screens: manifest }, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'passed', output: reviewOutput, docsOutput, screenshots: manifest.length, fixtureChecks: activeChecks.length, syntheticOnly: true, showcaseOnly }));
})().catch(error => { console.error(error); process.exitCode = 1; });
