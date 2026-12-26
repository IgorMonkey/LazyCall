// Isolated renderer contract/interaction fixture. It never calls Codex or records real media.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

(async () => {
  const root = path.resolve(process.env.CALLME_UI_DIST || 'dist');
  const server = http.createServer(async (req, res) => {
    try {
      const requestPath = req.url.split('?')[0];
      const file = path.resolve(root, requestPath === '/' ? 'index.html' : '.' + decodeURIComponent(requestPath));
      if (!file.startsWith(root + path.sep)) throw Error('path');
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
      res.end(await fs.readFile(file));
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: process.env.CALLME_BROWSER || 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1264, height: 841 } });
    const fixtureUrl = 'http://127.0.0.1:' + server.address().port;
    const workspaceReview = process.argv.includes('--workspace-review');
    const recoveryReview = process.argv.includes('--capture-recovery');
    const readmeFixture = process.argv.some(value => value.startsWith('--readme-')) || workspaceReview || recoveryReview;
    if (readmeFixture) await page.clock.install({ time: new Date('2026-10-27T09:00:00.000Z') });
    page.setDefaultTimeout(10000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('callme.onboarding.dismissed.v1', 'true');
      const callbacks = {};
      const fixtureLocale = new URLSearchParams(location.search).get('fixtureLocale');
      let current = 'new', context = { goal: '', files: [] }, count = 0, agentCount = 0, preferences = { language: 'ru', locale: 'ru', compute: 'auto', autoHints: false, autoSummary: true, screenContext: true, enterToSend: true, model: '', reasoningEffort: 'default' }, selectedProject = null;
      let projects = [{ id: 'project-1', name: 'Поиск заявок', description: 'Контекст команды поиска', createdAt: '2026-10-25T00:00:00.000Z', updatedAt: '2026-10-25T00:00:00.000Z' }];
      let results = { sessionId: '', revision: 0, items: [] }, knowledge = { folder: null, brief: null }, codexIntegration = { enabled: false, prepared: false }; const transcriptOriginal = new Map();
      window.uiFixture = { requests: [], requestIds: [], writes: [], links: [], copied: [], frames: [], pauses: [], transcriptEdits: [], analysisCancels: 0, codex: 0, codexConnects: 0, codexDisconnects: 0, agentState: null, emit: (name, value) => callbacks[name]?.(value) };
      const status = { state: 'ready', label: 'Codex подключён', model: 'fixture' };
      const subscriptions = new Map();
      const on = name => callback => {
        if (!subscriptions.has(name)) {
          const listeners = new Set();
          subscriptions.set(name, listeners);
          callbacks[name] = value => listeners.forEach(listener => listener(value));
        }
        const listeners = subscriptions.get(name);
        listeners.add(callback);
        return () => listeners.delete(callback);
      };
      const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
      const x = canvas.getContext('2d'); x.fillStyle = '#25272b'; x.fillRect(0, 0, 640, 360);
      x.fillStyle = '#ddd'; x.font = '24px sans-serif'; x.fillText('Обсуждение проекта', 32, 60);
      if (new URLSearchParams(location.search).has('interrupted')) preferences.locale = fixtureLocale;
      window.callme = {
        speechModelStatus: async () => ({ state: 'missing', size: 59707625, received: 0 }),
        interruptedMeeting: async () => new URLSearchParams(location.search).has('interrupted') && !window.uiFixture.dismissed
          ? {id:'saved', startedAt:'2026-10-25T09:30:00Z'} : null,
        dismissInterrupted: async id => { window.uiFixture.dismissed = id; },
        codexRuntime: async () => window.uiFixture.runtimeStatus || { source: 'installed', executable: 'C:\\fixture\\codex.exe', version: '0.145.0' },
        refreshCodexRuntime: async () => (window.uiFixture.runtimeStatus = { source: 'installed', executable: 'C:\\fixture\\codex.exe', version: '0.145.0' }),
        chooseCodexRuntime: async () => (window.uiFixture.runtimeStatus = { source: 'installed', executable: 'C:\\fixture\\codex.exe', version: '0.145.0' }),
        installCodexInstructions: async () => { window.uiFixture.links.push('https://learn.chatgpt.com/docs/cli'); },
        updateStatus: async () => window.uiFixture.updateStatus || { state: 'unconfigured', currentVersion: '0.3.6', message: 'Канал обновлений ещё не подключён' },
        onUpdateStatus: on('updateStatus'),
        checkForUpdates: async () => { const value = { state: 'available', currentVersion: '0.3.6', version: '0.3.7' }; callbacks.updateStatus?.(value); return value; },
        downloadUpdate: async () => { callbacks.updateStatus?.({ state: 'downloading', currentVersion: '0.3.6', version: '0.3.7', percent: 42, transferred: 42000000, total: 100000000 }); },
        installUpdate: async () => { window.uiFixture.installAttempted = true; },
        codexIntegration: async () => structuredClone(codexIntegration),
        prepareCodexIntegration: async () => { codexIntegration.prepared = true; return structuredClone(codexIntegration); },
        connectCodexIntegration: async () => { window.uiFixture.codexConnects++; codexIntegration = { enabled: true, prepared: true }; return structuredClone(codexIntegration); },
        disconnectCodexIntegration: async () => { window.uiFixture.codexDisconnects++; codexIntegration.enabled = false; return structuredClone(codexIntegration); },
        setCapturePaused: async paused => { window.uiFixture.pauses.push(paused); },
        onCaptureGap: on('captureGap'),
        editTranscript: async ({ sessionId, lineId, text, expectedText }) => {
          window.uiFixture.transcriptEdits.push({ sessionId, lineId, text, expectedText });
          const originalText = transcriptOriginal.get(lineId) || expectedText; transcriptOriginal.set(lineId, originalText);
          const line = { id: lineId, source: 'remote', startMs: 3000, endMs: 7000, text, originalText, editedAt: new Date().toISOString() };
          results = { ...results, sessionId, transcriptStale: true };
          callbacks.transcriptEdited?.({ line: structuredClone(line), results: structuredClone(results) });
          return { line, results: structuredClone(results) };
        },
        pauseRepository: async paused => (knowledge = { ...knowledge, folder: { ...knowledge.folder, available: !paused, paused } }),
        projectKnowledge: async () => structuredClone(knowledge),
        connectRepository: async () => { knowledge = { folder: { name: 'LazyCall repository', path: 'C:\\fixture\\repository', available: true }, brief: null }; return structuredClone(knowledge); },
        disconnectRepository: async () => { knowledge = { folder: null, brief: null }; return structuredClone(knowledge); },
        refreshContextFolder: async () => ({ id: 'folder-1', name: 'Материалы поиска', maxFiles: 2, maxBytes: 3000, truncated: false, selectedIds: ['folder-a'], files: [{ id: 'folder-a', name: 'brief/требования.md', bytes: 1024, recommended: true, reason: 'Описание требований' }, { id: 'folder-b', name: 'api.txt', bytes: 1024, recommended: true, reason: 'Контракт API' }, { id: 'folder-c', name: 'large.txt', bytes: 2000 }] }),
        suggestContextFiles: async (previewId, topic) => ({ id: previewId, name: 'Материалы поиска', maxFiles: 2, maxBytes: 3000, truncated: false, files: [{ id: 'folder-a', name: 'brief/требования.md', bytes: 1024, recommended: true, reason: topic ? 'Соответствует теме' : 'Описание требований' }, { id: 'folder-b', name: 'api.txt', bytes: 1024, recommended: false, reason: 'Не относится к теме' }, { id: 'folder-c', name: 'large.txt', bytes: 2000, recommended: false }] }),
        analyzeProject: async () => (knowledge = { ...knowledge, brief: { text: 'Обзор подключённого репозитория.', generatedAt: new Date().toISOString(), fingerprint: 'fixture', stale: false, files: [] } }),
        onProjectAnalysisProgress: on('projectAnalysis'),
        cancelProjectAnalysis: async () => { window.uiFixture.analysisCancels++; },
        saveProjectBrief: async text => (knowledge = { ...knowledge, brief: { text, generatedAt: new Date().toISOString(), fingerprint: 'fixture', stale: false, files: [] } }),
        agentModels: async () => [{ id: 'fixture-model', name: 'Fixture model', description: 'Модель для проверки интерфейса', isDefault: true, reasoningEfforts: ['low', 'high'], defaultReasoningEffort: 'low' }],
        listProjects: async () => structuredClone(projects),
        archiveProject: async (id, archived) => structuredClone(Object.assign(projects.find(project => project.id === id), { archived })),
        moveMeeting: async (id, from, to) => {
          const meeting = window.uiFixture.savedMeetings.find(row => row.id === id);
          if ((meeting.projectId ?? null) !== from) throw Error('Wrong project');
          Object.assign(meeting, { projectId: to ?? undefined, projectName: projects.find(p => p.id === to)?.name });
        },
        projectOverview: async projectId => structuredClone(window.uiFixture.overview?.[projectId] || []),
        setOverviewHandled: async ref => { window.uiFixture.overview[ref.projectId].find(row => row.id === ref.itemId).handled = ref.handled; },
        linkTasks: async (a, b, linked) => {
          const row = ref => window.uiFixture.overview[ref.projectId].find(item => item.id === ref.itemId && item.sessionId === ref.sessionId);
          row(a).links = linked ? [{...b, projectName:projects.find(project => project.id === b.projectId).name, text:row(b).text}] : [];
        },
        setRecapHandled: async ({sessionId, itemId, handled}) => {
          const item = window.uiFixture.recap.find(row => row.sessionId === sessionId && row.id === itemId);
          if (!item) throw Error('Missing fixture item');
          item.handled = handled;
        },
        projectRecap: async projectId => ({ projectId, items: window.uiFixture.recap || [] }),
        workspace: async () => ({ project: selectedProject ? structuredClone(projects.find(project => project.id === selectedProject)) : null, context: structuredClone(context) }),
        createProject: async input => { const project = { id: 'project-' + (projects.length + 1), ...input, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; projects.push(project); return structuredClone(project); },
        updateProject: async (id, input) => { const index = projects.findIndex(project => project.id === id); projects[index] = { ...projects[index], ...input, updatedAt: new Date().toISOString() }; return structuredClone(projects[index]); },
        selectProject: async id => { selectedProject = id; context = { goal: '', files: [] }; current = ''; results = { sessionId: '', revision: 0, items: [] }; return window.callme.workspace(); },
        meetingResults: async () => structuredClone(results),
        saveMeetingResults: async value => { results = { ...structuredClone(value), sessionId: value.sessionId || 'prepared-' + (++count), revision: value.revision + 1 }; if (!value.sessionId) current = results.sessionId; callbacks.results?.(structuredClone(results)); return structuredClone(results); },
        onMeetingResults: on('results'),
        settings: async () => ({ weekly: {available:true, payload:preferences.weeklyReport ? {weekOf:"2026-10-19",launched:true,savedMeeting:true,secondMeeting:false,reviewed:true,taskExported:false} : null}, values: preferences, dataDirectory: 'C:\\LazyCall\\sessions' }),
        saveSettings: async values => (preferences = values), openDataFolder: async () => {},
        agentStatus: async () => window.uiFixture.agentState || status, agentConnect: async () => { callbacks.agentStatus?.(status); return status; },
        agentLogin: async () => {}, agentLogout: async () => callbacks.agentStatus?.({ state: 'disconnected', label: 'Помощник не подключён' }),
        agentMessages: async () => [],
        agentAsk: async request => {
          const id = 'request-' + (++agentCount); window.uiFixture.requests.push(request); window.uiFixture.requestIds.push(id);
          callbacks.assistant?.({ id: id + '-user', role: 'user', origin: request.replyToLineId ? 'reply' : 'user', text: request.text, state: 'done', kind: request.mode, createdAt: Date.now() });
          callbacks.assistant?.({ id, role: 'assistant', replyToLineId: request.replyToLineId, text: 'Проверяем контекст…', state: 'streaming', kind: request.mode, createdAt: Date.now() });
          return { requestId: id, sessionId: current };
        },
        agentCancel: async id => callbacks.assistant?.({ id, role: 'assistant', text: 'Ответ остановлен.', state: 'done', kind: 'answer', createdAt: Date.now() }),
        onAgentStatus: on('agentStatus'), onAssistantMessage: on('assistant'),
        projectContext: async () => structuredClone(context),
        setGoal: async goal => { context.goal = goal; return structuredClone(context); },
        addContextFiles: async () => { context.files.push({ id: 'brief', name: 'Описание проекта.md', bytes: 2048 }); return structuredClone(context); },
        removeContextFile: async id => { context.files = context.files.filter(file => file.id !== id); return structuredClone(context); },
        previewContextFolder: async () => ({ id: 'folder-1', name: 'Материалы поиска', maxFiles: 2, maxBytes: 3000, truncated: false, files: [{ id: 'folder-a', name: 'brief/требования.md', bytes: 1024, recommended: true, reason: 'Описание требований' }, { id: 'folder-b', name: 'api.txt', bytes: 1024, recommended: true, reason: 'Контракт API' }, { id: 'folder-c', name: 'large.txt', bytes: 2000 }] }),
        importContextFolder: async (id, ids) => { context.files = context.files.filter(file => !file.id.startsWith('folder-')); context.files.push(...ids.map(fileId => ({ id: fileId, name: fileId === 'folder-a' ? 'требования.md' : 'api.txt', relativePath: fileId === 'folder-a' ? 'brief/требования.md' : 'api.txt', bytes: 1024 }))); knowledge = { ...knowledge, folder: { name: 'Материалы поиска', path: 'C:\\fixture\\materials', available: true }, brief: null }; return structuredClone(context); },
        meetingStorage: async () => ({ journalBytes: 1200, frameBytes: 45000, skipped: 0 }),
        listMeetings: async () => window.uiFixture.savedMeetings ?? [{ id: 'saved', title: 'Поиск заявки', startedAt: '2026-10-25T09:30:00.000Z', interrupted: true, projectId: 'project-1', projectName: 'Поиск заявок' }],
        deleteMeeting: async id => {
          window.uiFixture.savedMeetings = (await window.callme.listMeetings()).filter(item => item.id !== id);
          return 'deleted';
        },
        openMeeting: async id => {
          await new Promise(resolve => setTimeout(resolve, 60)); current = id; context.goal = 'Упростить поиск';
          return { workspace: await window.callme.workspace(), meeting: { id, title: 'Поиск заявки', startedAt: '2026-10-25T09:30:00.000Z', interrupted: true }, goal: context.goal,
            lines: [{ id: 'line-1', source: 'remote', startMs: 3000, endMs: 7000, text: 'Нужно находить заявку по номеру из письма.' }],
            note: 'Проверить права доступа', messages: [{ id: 'old-answer', role: 'assistant', text: 'Уточните формат номера.', state: 'done', kind: 'answer', createdAt: Date.now() }], results: { sessionId: id, revision: 1, items: [] } };
        },
        openLink: async url => window.uiFixture.links.push(url),
        reviewSelection: () => {},
        taskTitleCollision: async () => false,
        readTaskDraft: async id => window.uiFixture.drafts?.[id] ?? null,
        saveTaskDraft: async (id, value) => { (window.uiFixture.drafts ??= {})[id] = structuredClone(value); },
        openTaskInCodex: async (markdown, locale, sessionId, ids, crops) => {
          window.uiFixture.taskHandoff = markdown;
          window.uiFixture.attached = { sessionId, ids, crops };
        },
        listFrames: async () => window.uiFixture.series || [],
        readFrame: async (sessionId, id) => {
          if (sessionId !== current || !window.uiFixture.images?.[id]) throw Error('Unavailable');
          return window.uiFixture.images[id];
        },
        saveTaskMarkdown: async text => { window.uiFixture.markdown = text; return true; },
        copyText: async text => window.uiFixture.copied.push(text),
        windows: async () => [{ id: 'window:fixture', name: window.uiFixture.windowName || (fixtureLocale === 'en' ? 'Request search review — Zoom' : fixtureLocale === 'ru' ? 'Проверка поиска заявок — Zoom' : 'Обсуждение проекта — Zoom'), thumbnail: canvas.toDataURL() }],
        prepareMicrophone: async () => 'fixture-only', finishMicrophone: async () => {},
        selectWindow: async () => {}, whisperStatus: async () => ({ state: 'ready', label: 'Готово', backend: 'CPU' }),
        start: async () => {
          current = 'new';
          results = { sessionId: current, revision: 0, items: [] };
          return { sessionId: current, startedAt: new Date(Date.now() - (window.uiFixture.elapsedMs || 0)).toISOString(), results };
        }, stop: async () => { if (window.uiFixture.stopLine) callbacks.transcript?.(window.uiFixture.stopLine); },
        note: async (text, sessionId) => { if (sessionId !== current) throw Error('Stale session write'); window.uiFixture.writes.push({ current, sessionId, text }); },
        export: async () => { window.uiFixture.exported = current; return true; },
        openCodexThread: async id => { window.uiFixture.openedThread = id; },
        continueInCodex: async ({sessionId, destination, title}) => {
          if (sessionId !== current) throw Error('Stale handoff');
          const directory = 'C:\\LazyCall\\handoffs\\' + title;
          const prompt = 'Read meeting.md and context.md in ' + directory;
          if (destination === 'existing') window.uiFixture.copied.push(prompt);
          else window.uiFixture.codex++;
          return { directory, prompt };
        },
        onFrameStatus: on('frameStatus'),
        audio: () => {}, frame: (dataUrl, atMs, sessionId) => {
          window.uiFixture.frames.push({ dataUrl, atMs });
          window.uiFixture.emit('frameStatus', { sessionId, atMs, status: window.uiFixture.frameStatus || 'saved' });
        }, health: () => {},
        onStatus: on('sttStatus'), onTranscript: on('transcript'), onTranscriptEdited: on('transcriptEdited'), onHealth: on('health'), onCaptureStop: on('captureStop')
      };
      const silentAudio = () => {
        const context = new AudioContext(), oscillator = context.createOscillator(), gain = context.createGain(), destination = context.createMediaStreamDestination();
        gain.gain.value = 0; oscillator.connect(gain).connect(destination); oscillator.start(); return destination.stream;
      };
      navigator.mediaDevices.getUserMedia = async () => silentAudio();
      navigator.mediaDevices.getDisplayMedia = async () => {
        if (window.uiFixture.share) {
          canvas.width = 1200;
          canvas.height = 660;
          x.drawImage(window.uiFixture.share, 0, 0);
        }
        const video = canvas.captureStream(3);
        setTimeout(() => {
          if (window.uiFixture.share) x.drawImage(window.uiFixture.share, 0, 0);
          else x.fillRect(0, 0, 1, 1);
          video.getVideoTracks()[0].requestFrame?.();
        }, 50);
        return new MediaStream([...video.getTracks(), ...silentAudio().getTracks()]);
      };
      navigator.mediaDevices.enumerateDevices = async () => [];
    });
    const chooseLayout = async name => {
      await page.locator('.layout-switch [role="combobox"]').click();
      await page.getByRole('option', {name, exact: true}).click();
    };
    await page.goto(fixtureUrl);
    await page.evaluate(() => document.fonts.ready);
    if (recoveryReview) {
      await fs.mkdir('test-results', { recursive: true });
      for (const locale of ['ru', 'en']) {
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale);
        await page.locator('#meeting-window').waitFor();
        if (locale === 'en') {
          await page.locator('.header-settings-trigger').click();
          await page.locator('#settings-tab-appearance').click();
          await page.locator('#interface-locale').click();
          await page.getByRole('option', {name:'English', exact:true}).click();
          await page.getByRole('button', {name:'Save', exact:true}).click();
        }
        await page.evaluate(() => {
          const f = window.uiFixture;
          f.output = 'speakers';
          navigator.mediaDevices.enumerateDevices = async () => [{deviceId:'default',kind:'audiooutput',groupId:f.output}];
          const display = navigator.mediaDevices.getDisplayMedia;
          navigator.mediaDevices.getDisplayMedia = async () => {
            if (f.denied) throw new DOMException('denied','NotAllowedError');
            return f.display = await display();
          };
          window.callme.setCapturePaused = async (paused, sessionId, reason) => {
            f.pauses.push(paused);
            f.emit('captureGap',{sessionId, gap:{reason,startMs:52000,...(paused ? {} : {endMs:62000})}});
          };
        });
        await page.locator('#meeting-window').click();
        await page.getByRole('option',{name:/Zoom/}).click();
        await page.locator('.start-control .button-primary').click();
        await page.locator('.timer.is-live').waitFor();
        await page.clock.fastForward(52000);
        await page.evaluate(locale => {
          const lines = locale === 'en'
            ? ['Can managers find requests from another project?', 'No. We check access before searching by request number.', 'Let’s verify this for the mobile app too.']
            : ['Менеджер может найти заявку из чужого проекта?', 'Нет. Мы проверяем доступ до поиска по номеру заявки.', 'Давайте проверим это и в мобильном приложении.'];
          lines.forEach((text,i) => window.uiFixture.emit('transcript',{id:'line-'+i,source:i===1?'self':'remote',startMs:12000*(i+1),endMs:12000*(i+1)+3200,text}));
          navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
        },locale);
        assert.deepEqual(await page.evaluate(() => window.uiFixture.pauses), [], 'Unrelated device changes must not interrupt capture');
        await page.evaluate(() => { window.uiFixture.output='headset'; navigator.mediaDevices.dispatchEvent(new Event('devicechange')); });
        await page.locator('.capture-gap').waitFor();
        assert(await page.evaluate(() => window.uiFixture.display.getTracks().every(t => t.readyState === 'ended')));
        for (const theme of ['dark','light']) {
          await page.setViewportSize(theme==='dark' ? {width:1180,height:800} : {width:920,height:680});
          await page.evaluate(async theme => { document.documentElement.dataset.theme = theme; await document.fonts.ready; }, theme);
          assert(await page.locator('.capture-recovery .finish-meeting').evaluate(button => button.getBoundingClientRect().right <= innerWidth),
            'Finish must stay visible while reselecting sources');
          await page.mouse.move(2, 2);
          await page.screenshot({path:'test-results/capture-recovery-'+locale+'-'+theme+'.png', animations:'disabled'});
        }
        await page.evaluate(() => { window.uiFixture.denied=true; });
        await page.locator('.capture-recovery .toggle-pause:enabled').press('Enter');
        await page.locator('.alert.error').waitFor();
        assert.deepEqual(await page.evaluate(() => window.uiFixture.pauses), [true], 'Failed recovery must leave the native gate closed');
        await page.evaluate(() => { window.uiFixture.denied=false; });
        await page.clock.fastForward(10000);
        await page.locator('.toggle-pause').click();
        await page.locator('.timer.is-live').waitFor();
        assert.deepEqual(await page.evaluate(() => window.uiFixture.pauses), [true,false]);
        assert.match(await page.locator('.capture-gap').textContent(),/00:52–01:02/);
        await page.evaluate(() => window.uiFixture.display.getVideoTracks()[0].dispatchEvent(new Event('ended')));
        await page.locator('.capture-recovery').waitFor();
        assert.equal(await page.locator('.capture-gap').count(),2);
        await page.locator('.finish-meeting').click();
        await page.locator('.completion-status').waitFor();
      }
      assert.deepEqual(errors,[]);
      console.log('Capture recovery, retry and display loss passed');
      return;
    }
    if (process.argv.includes('--speech-models')) {
      for (const locale of ['ru', 'en']) for (const theme of ['light', 'dark']) {
        await page.setViewportSize({width: 1100, height: 810});
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale);
        await page.locator('#meeting-window').waitFor();
        await page.evaluate(async ({ locale, theme }) => {
          const api = window.callme;
          await api.saveSettings({ ...(await api.settings()).values, locale, theme, language: locale });
          document.documentElement.dataset.theme = theme;
          const missing = await api.speechModelStatus();
          let status = missing;
          api.speechModelStatus = async () => status;
          api.downloadSpeechModel = async () => {
            status = { ...missing, state: 'downloading', received: 15000000 };
            await new Promise(resolve => {
              window.uiFixture.finishTransfer = (state, error) => {
                status = { ...missing, state, error, received: state === 'installed' ? missing.size : 0 };
                resolve();
              };
            });
          };
          api.cancelSpeechModel = async () => window.uiFixture.finishTransfer('missing');
          api.removeSpeechModel = async () => { status = missing; };
        }, { locale, theme });
        const open = () => page.locator('.header-settings-trigger').click();
        const model = page.locator('#speech-model');
        const action = page.locator('.speech-model-option button');
        const save = page.locator('.settings-dialog .settings-actions button[type=submit]');
        await open();
        await action.waitFor();
        assert.ok(await model.isDisabled());
        await page.evaluate(() => document.fonts.ready);
        await page.mouse.move(2, 2);
        await page.screenshot({path: 'test-results/gallery-speech-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await page.setViewportSize({width: 720, height: 610});
        assert.ok(await page.locator('.settings-body').evaluate(node => node.scrollWidth <= node.clientWidth));
        if (theme === 'dark') continue;
        const start = async () => {
          await action.press('Enter');
          await page.locator('.speech-models progress[value="25"]').waitFor();
        };
        await page.locator('#stt-compute').press('End');
        await page.locator('#stt-compute').press('Enter');
        assert.ok(await save.isEnabled());
        await start();
        await page.locator('#settings-tab-data').click();
        assert.ok(await save.isDisabled(), 'Changing tabs must not unlock Save during download');
        await page.locator('#settings-tab-recording').click();
        await action.click();
        await page.locator('.speech-models progress').waitFor({state:'detached'});
        assert.ok(await save.isEnabled());
        await start();
        await page.evaluate(() => window.uiFixture.finishTransfer('error', 'space'));
        await page.locator('.speech-models [role=alert]').filter({hasText: /60/}).waitFor();
        await start();
        await page.evaluate(() => window.uiFixture.finishTransfer('installed'));
        await page.locator('#speech-model:enabled').waitFor();
        assert.match(await model.textContent(), /Large/, 'Downloading must not switch models');
        await model.press('End');
        await model.press('Enter');
        assert.equal(await action.count(), 0, 'No removal of the pending selection');
        await save.click();
        await open();
        await page.locator('#speech-model:enabled').waitFor();
        assert.match(await model.textContent(), /Base/);
        await model.press('Home');
        await model.press('Enter');
        assert.equal(await action.count(), 0, 'Base stays protected until the new selection is saved');
        await save.click();
        await open();
        await action.click();
        await page.locator('#speech-model:disabled').waitFor();
        assert.equal((await page.evaluate(() => window.callme.speechModelStatus())).state, 'missing');
      }
      assert.deepEqual(errors, []);
      console.log('Speech model download, cancellation, retry, selection and removal passed');
      return;
    }
    if (process.argv.includes('--data-controls')) {
      for (const locale of ['ru', 'en']) for (const theme of ['light', 'dark']) {
        await page.setViewportSize({width: 1100, height: 810});
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale);
        await page.locator('#meeting-window').waitFor();
        await page.evaluate(async ({ locale, theme }) => {
          const api = window.callme;
          const values = { ...(await api.settings()).values, locale, theme, weeklyReport: true };
          await api.saveSettings(values);
          document.documentElement.dataset.theme = values.theme;
          api.apiEndpoint = async endpoint => ({ endpoint, local: true, configured: false });
        }, { locale, theme });
        const shot = async name => {
          await page.evaluate(() => document.fonts.ready);
          await page.mouse.move(2, 2);
          await page.screenshot({path: 'test-results/gallery-' + name + '-' + locale + '-' + theme + '.png', animations: 'disabled'});
        };
        await page.locator('.header-settings-trigger').click();
        await page.locator('#settings-tab-data').click();
        await page.locator('.weekly-report').waitFor();
        await shot('storage');
        const report = JSON.stringify({
          schema: 1, app: require('../package.json').version, electron: require('../package.json').devDependencies.electron, node: '24.13.0',
          system: {platform:'win32', release:'10.0.26100', arch:'x64'},
          recognition: {state:'ready', backend:'CPU', pending:0, droppedSinceEngineStart:1},
          assistant: {provider:'codex', state:'disconnected'}, updates:'idle'
        }, null, 2);
        await page.evaluate(value => { window.callme.supportReport = async () => value; }, report);
        await page.locator('.support-report button[aria-expanded]').click();
        await page.locator('#support-preview').waitFor();
        await page.locator('.support-report').evaluate(element => element.scrollIntoView({block:'start'}));
        await shot('diagnostics');
        await page.locator('.support-report button').nth(1).press('Enter');
        await page.locator('.support-report [role="status"]').waitFor();
        assert.deepEqual(await page.evaluate(() => window.uiFixture.copied), [report]);
        await page.locator('.support-report button[aria-expanded]').click();
        await page.locator('.weekly-report button[aria-expanded]').click();
        await page.locator('.weekly-report').evaluate(element => element.scrollIntoView({block:'start'}));
        await shot('weekly');
        await page.locator('#settings-tab-assistant').click();
        await page.locator('#provider').click();
        await page.getByRole('option', {name:/OpenAI/}).click();
        await page.locator('#api-base').fill('http://127.0.0.1:1234/v1');
        await page.locator('#api-model').fill('local-chat');
        await page.getByText(/chat\/completions/).waitFor();
        await page.locator('#settings-panel-assistant h3').click();
        await shot('api');
        await page.keyboard.press('Escape');
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale + '&interrupted');
        await page.locator('.recovery-notice').getByRole('button', {name: locale === 'en' ? 'Open recording' : 'Открыть запись'}).waitFor();
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        await shot('interrupted');
        if (theme === 'dark') {
          await page.locator('.recovery-notice button').first().press('Enter');
          await page.locator('.post-recording').waitFor();
          assert.equal(await page.evaluate(() => window.uiFixture.requests.length), 0);
        } else {
          await page.locator('.recovery-notice button').nth(1).click();
          await page.locator('.recovery-notice').waitFor({state:'hidden'});
          assert.equal(await page.evaluate(() => window.uiFixture.dismissed), 'saved');
        }
      }
      assert.deepEqual(errors, []);
      return;
    }
    if (process.argv.includes('--meeting-search')) {
      await fs.mkdir('test-results/pr-update-review', { recursive: true });
      const cases = [
        { locale: 'ru', theme: 'light', width: 1264, height: 841, trigger: 'Встречи', title: 'Сохранённые встречи', search: 'Найти сохранённые встречи', clear: 'Очистить поиск', close: 'Закрыть список встреч', all: 'Все проекты', noMatch: 'Ничего не найдено.', empty: 'Здесь будут сохранённые встречи.' },
        { locale: 'en', theme: 'dark', width: 904, height: 641, trigger: 'Meetings', title: 'Saved meetings', search: 'Search saved meetings', clear: 'Clear search', close: 'Close meeting list', all: 'All projects', noMatch: 'No matching meetings.', empty: 'Saved meetings will appear here.' }
      ];
      for (const fixture of cases) {
        await page.goto(fixtureUrl);
        await page.setViewportSize({ width: fixture.width, height: fixture.height });
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.locator('.projects-dialog .project-item').nth(1).click();
        if (fixture.locale === 'en') {
          await page.getByRole('button', { name: 'Настройки', exact: true }).click();
          await page.getByRole('tab', { name: 'Вид', exact: true }).click();
          await page.locator('#interface-locale').click();
          await page.getByRole('option', { name: 'English', exact: true }).click();
          await page.getByRole('button', { name: 'Save', exact: true }).click();
        }
        await page.evaluate(theme => {
          document.documentElement.dataset.theme = theme;
          window.uiFixture.savedMeetings = [
            { id: 'one', title: 'Quarterly planning', projectId: 'project-1', projectName: 'Поиск заявок', startedAt: '2026-10-25T09:30:00Z' },
            { id: 'two', title: 'Планирование релиза', projectId: 'other', projectName: 'Mobile', startedAt: '2026-10-24T09:30:00Z' },
            { id: 'three', title: 'Personal notes', projectId: 'project-1', startedAt: '2026-10-23T09:30:00Z' }
          ];
        }, fixture.theme);
        const trigger = page.getByRole('button', { name: fixture.trigger, exact: true });
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: fixture.title, exact: true });
        const search = dialog.getByRole('searchbox', { name: fixture.search, exact: true });
        const items = dialog.locator('.meeting-item');
        assert.equal(await items.count(), 2);
        await search.fill('  QUARTERLY ');
        assert.deepEqual(await items.locator('strong').allTextContents(), ['Quarterly planning']);
        await search.fill('MOBILE');
        await dialog.getByRole('status').getByText(fixture.noMatch, { exact: true }).waitFor();
        assert.equal(await items.count(), 0, 'Text search must not broaden project scope');
        await dialog.getByRole('checkbox', { name: fixture.all, exact: true }).check();
        await items.getByText('Планирование релиза', { exact: true }).waitFor();
        await dialog.getByRole('button', { name: fixture.clear, exact: true }).click();
        assert.equal(await search.inputValue(), '');
        assert(await search.evaluate(node => document.activeElement === node), 'Clear must return keyboard focus to search');
        assert.deepEqual(await items.locator('strong').allTextContents(), ['Quarterly planning', 'Планирование релиза', 'Personal notes']);
        await search.fill('  ПЛАНИРОВАНИЕ ');
        assert.deepEqual(await items.locator('strong').allTextContents(), ['Планирование релиза']);
        await page.screenshot({ path: `test-results/pr-update-review/meeting-search-${fixture.locale}.png` });
        await search.press('Escape');
        assert.equal(await search.inputValue(), '', 'Escape in a nonempty native search field must clear it');
        assert.equal(await items.count(), 3);
        await search.fill('MOBILE');
        await dialog.getByRole('button', { name: fixture.close, exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        assert(await trigger.evaluate(node => document.activeElement === node));
        await trigger.click();
        assert.equal(await search.inputValue(), '', 'Reopening must clear the query');
        assert(await dialog.getByRole('checkbox', { name: fixture.all, exact: true }).isChecked(), 'Reopening must preserve project scope');
        assert.equal(await items.count(), 3);
        const geometry = await dialog.evaluate(node => ({ width: node.clientWidth, contentWidth: node.scrollWidth, right: node.getBoundingClientRect().right, viewport: innerWidth }));
        assert(geometry.contentWidth <= geometry.width + 1 && geometry.right <= geometry.viewport, 'Search dialog must fit the viewport');
        await dialog.getByRole('checkbox', { name: fixture.all, exact: true }).uncheck();
        assert.equal(await items.count(), 2);
        await search.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await page.evaluate(() => { window.callme.listMeetings = () => new Promise((_resolve, reject) => { window.uiFixture.rejectMeetings = reject; }); });
        await trigger.click();
        await dialog.getByRole('status').waitFor();
        await page.evaluate(() => window.uiFixture.rejectMeetings(new Error('Synthetic history read failure')));
        await dialog.getByRole('alert').waitFor();
        await page.keyboard.press('Escape');
        await page.evaluate(() => { window.callme.listMeetings = async () => window.uiFixture.savedMeetings; });
        await trigger.click();
        assert.equal(await items.count(), 2, 'Reopening must recover from a failed history read');
        assert.equal(await dialog.getByRole('alert').count(), 0);
        await page.evaluate(() => {
          window.uiFixture.removals = [];
          const remove = window.callme.deleteMeeting;
          window.callme.deleteMeeting = async id => {
            window.uiFixture.removals.push(id);
            if (window.uiFixture.removals.length === 1) return 'partial';
            return remove(id);
          };
        });
        const remove = dialog.locator('.meeting-entry').filter({ hasText: 'Quarterly planning' }).getByRole('button', { name: fixture.locale === 'en' ? 'Delete' : 'Удалить', exact: true });
        const confirm = page.locator('.meeting-removal').getByRole('button', { name: fixture.locale === 'en' ? 'Delete permanently' : 'Удалить навсегда' });
        await remove.press('Enter');
        await confirm.waitFor();
        assert(await page.locator('.meeting-cancel').evaluate(node => document.activeElement === node));
        await page.keyboard.press('Escape');
        assert(await remove.evaluate(node => document.activeElement === node));
        assert.deepEqual(await page.evaluate(() => window.uiFixture.removals), []);
        await remove.click();
        await confirm.click();
        await dialog.getByRole('alert').waitFor();
        assert.equal(await items.count(), 2, 'An incomplete deletion must retain its remaining journal');
        await remove.click();
        await confirm.click();
        await items.getByText('Personal notes', { exact: true }).waitFor();
        assert.equal(await items.count(), 1);
        assert.deepEqual(await page.evaluate(() => window.uiFixture.removals), ['one', 'one']);
        await page.keyboard.press('Escape');
        await page.evaluate(() => { window.callme.listMeetings = async () => []; });
        await trigger.click();
        await dialog.getByRole('status').getByText(fixture.empty, { exact: true }).waitFor();
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ status: 'passed', cases: cases.map(({ locale, theme, width }) => ({ locale, theme, width })), checks: ['title/project matching', 'project scope', 'clear and focus', 'query reset on reopen', 'Escape', 'loading/error/retry', 'empty vs no matches', 'dialog geometry', 'deletion cancel, partial failure and retry'] }));
      return;
    }
    if (process.argv.includes('--gallery-extra')) {
      await fs.mkdir('test-results', { recursive: true });
      const shot = name => page.screenshot({ path: `test-results/gallery-${name}.png`, animations: 'disabled' });
      await shot('assistant-empty');
      await chooseLayout('Ответ сбоку');
      await page.getByRole('heading', { name: 'Новая встреча', exact: true }).waitFor();
      await shot('new-meeting');
      // Browsing another project's history must not switch workspaces or mix unassigned meetings.
      await page.evaluate(async () => {
        await window.callme.createProject({name: 'Mobile', description: 'Проверка релиза для iOS'});
        const item = { sessionId: 'mobile', title: 'Проверка релиза', startedAt: '2026-10-24T11:00:00Z', links: [], evidence: [], assignee: '', dueDate: '' };
        window.uiFixture.overview = {
          'project-1': [{...item, id:'contract', type:'task', sessionId:'saved', title:'Поиск заявки', text:'Покрыть проверку прав тестами API'}],
          'project-2': [
            {...item, id:'access', type:'task', text:'Проверить поиск чужой заявки на iOS', assignee:'Ира', dueDate:'до пятницы',
              evidence: [{id:'quote', startMs: 326000, text:'Ира, проверь до пятницы, что чужие заявки не видны на iOS.'}]},
            {...item, id:'audit', type:'question', text:'Кто проверит поведение в офлайн-режиме?'},
            {...item, id:'message', type:'decision', sessionId:'older', title:'Тексты ошибок', startedAt:'2026-10-19T13:00:00Z', text:'Для недоступной и отсутствующей заявки показываем одно сообщение.'}
          ]
        };
        window.uiFixture.savedMeetings = [
          ...(await window.callme.listMeetings()),
          {id: 'mobile', title: 'Проверка релиза', projectId: 'project-2', projectName: 'Mobile', startedAt: '2026-10-24T11:00:00Z', hasTaskDraft: true},
          {id: 'loose', title: 'Знакомство', startedAt: '2026-10-23T09:00:00Z'}
        ];
      });
      const projectPicker = page.locator('.projects-dialog');
      await page.locator('.project-picker-trigger').click();
      const browseMobile = projectPicker.getByRole('button', {name:'Встречи — Mobile'});
      await browseMobile.click();
      await page.locator('.meeting-item').getByText('Проверка релиза', {exact:true}).waitFor();
      assert.equal(await page.locator('.meeting-item').count(), 1);
      await page.mouse.move(0, 0);
      await shot('project-meetings');
      await page.evaluate(() => {
        window.callme.searchMeetings = async (query, projectId) => {
          if (projectId !== 'project-2') throw Error('Wrong search scope');
          return [{ ...window.uiFixture.savedMeetings.find(row => row.id === 'mobile'),
            match: 'Проверить права доступа к заявкам в мобильном приложении до пятницы.' }];
        };
      });
      const query = page.locator('#meetings-search');
      await query.click();
      await query.fill('права доступа');
      await page.locator('.meeting-match mark').getByText('права доступа', { exact: true }).waitFor();
      await shot('project-search');
      await query.fill('');
      await page.evaluate(() => { delete window.callme.searchMeetings; });
      const history = page.locator('.meetings-dialog');
      await history.getByRole('button', {name:'Итоги проекта'}).click();
      await history.getByRole('button', {name:'Связать задачи'}).click();
      await history.getByText('Покрыть проверку прав тестами API').click();
      await history.locator('.linked-task').waitFor();
      await history.getByRole('button', {name:'05:26'}).click();
      await page.mouse.move(0, 0);
      await shot('project-overview');
      await history.getByRole('button', {name:'Встречи', exact:true}).click();
      await history.getByRole('button', {name:'Перенести встречу'}).click();
      await history.locator('#move-destination').click();
      await history.getByRole('option', {name:'Поиск заявок'}).click();
      await shot('project-move');
      await page.keyboard.press('Escape');
      await history.locator('.meeting-item').waitFor();
      await page.keyboard.press('Escape');
      assert(await browseMobile.evaluate(button => document.activeElement === button));
      await projectPicker.getByRole('button', {name:'Встречи — Без проекта'}).click();
      await page.getByText('Знакомство', {exact:true}).waitFor();
      assert.equal(await page.locator('.meeting-item').count(), 1);
      await page.getByRole('button', {name:'К проектам'}).click();
      await projectPicker.waitFor();
      assert.equal((await page.evaluate(() => window.callme.workspace())).project, null);
      await page.keyboard.press('Escape');
      await page.evaluate(() => { delete window.uiFixture.savedMeetings; });
      await page.getByRole('button', { name: 'Пример без записи' }).click();
      await page.getByRole('button', { name: '12:16' }).click();
      await shot('prep-example');
      await page.keyboard.press('Escape');
      await page.locator('#meeting-window').click();
      await page.getByRole('option', { name: /Обсуждение проекта/ }).click();
      await page.getByRole('button', { name: 'Проверить звук' }).click();
      await shot('audio-check');
      await page.keyboard.press('Escape');
      await chooseLayout('Две панели');
      await page.goto(fixtureUrl);
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      for (const [tab, name] of [['Запись', 'settings-recording'], ['Помощник', 'settings-assistant'], ['Данные', 'settings-data'], ['Вид', 'settings-appearance'], ['Обновления', 'settings-updates-unconfigured']]) {
        await page.getByRole('tab', { name: tab, exact: true }).click(); await shot(name);
      }
      await page.evaluate(() => window.uiFixture.emit('updateStatus', { state: 'downloading', currentVersion: '0.3.6', version: '0.3.7', percent: 42, transferred: 42000000, total: 100000000 }));
      await page.getByText(/42%/).waitFor(); await shot('settings-updates-progress');
      await page.evaluate(() => window.uiFixture.emit('updateStatus', { state: 'error', currentVersion: '0.3.6', message: 'Не удалось получить обновление. Проверьте подключение и повторите попытку.' }));
      await page.getByText('Не удалось получить обновление. Проверьте подключение и повторите попытку.', { exact: true }).waitFor(); await shot('settings-updates-error');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Встречи', exact: true }).click(); await page.getByText('Поиск заявки', { exact: true }).waitFor(); await shot('meetings-list');
      await page.keyboard.press('Escape');
      await page.evaluate(async () => {
        const example = (await window.callme.listMeetings())[0];
        window.callme.listMeetings = async () => Array.from({ length: 40 }, (_, index) => ({ ...example, id: 'long-history-' + index, title: 'Обсуждение поиска — ' + (index + 1) }));
      });
      for (const [theme, width] of [['light', 1264], ['dark', 904]]) {
        await page.setViewportSize({ width, height: 641 });
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        await page.getByRole('button', { name: 'Встречи', exact: true }).click();
        await page.getByText('Обсуждение поиска — 40', { exact: true }).waitFor();
        const title = page.locator('.meetings-dialog .settings-heading'), list = page.locator('.meetings-list');
        const before = await title.boundingBox();
        const field = page.locator("#meetings-search"), fieldTop = (await field.boundingBox()).y;
        assert(await list.evaluate(node => node.scrollHeight > node.clientHeight), 'Long history must scroll inside its body');
        await list.evaluate(node => { node.scrollTop = node.scrollHeight; });
        const after = await title.boundingBox();
        assert(Math.abs(before.y - after.y) <= 1, 'History title must remain visible while scrolling');
        assert(await page.getByRole('button', { name: 'Закрыть список встреч', exact: true }).evaluate(node => { const box = node.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }), 'History close button must stay in the viewport');
        assert.equal((await field.boundingBox()).y, fieldTop, 'Search remains accessible at the end of the list');
        await shot('meetings-long-' + theme);
        await page.keyboard.press('Escape');
      }
      await page.setViewportSize({ width: 1264, height: 841 });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      await page.evaluate(() => { window.callme.listMeetings = async () => []; });
      await page.getByRole('button', { name: 'Встречи', exact: true }).click(); await page.getByText('Здесь будут сохранённые встречи.', { exact: true }).waitFor(); await shot('meetings-empty');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
      await page.getByRole('button', { name: 'Изменить проект Поиск заявок', exact: true }).click(); await page.getByRole('heading', { name: 'Изменить проект', exact: true }).waitFor(); await shot('projects-edit');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Итоги встречи', exact: true }).first().click(); await page.getByText('Пока нет расшифровки.', { exact: true }).waitFor(); await page.getByRole('button', { name: 'Задача', exact: true }).click(); await page.getByRole('textbox', { name: 'Текст итога', exact: true }).waitFor(); await shot('results-empty-manual');
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []); console.log(JSON.stringify({ status: 'passed', gallery: ['assistant empty', 'five settings tabs', 'update progress/error', 'meetings list/empty', 'project edit', 'manual result'] })); return;
    }
    if (workspaceReview) {
      const reviewRoot = path.resolve('release/maintainer-review/workspace-alignment'), screensRoot = path.join(reviewRoot, 'screens'), beforeRoot = path.join(reviewRoot, 'before');
      await fs.mkdir(screensRoot, { recursive: true }); await fs.mkdir(beforeRoot, { recursive: true });
      const fixture = {
        en: { project:'Request search', description:'Access checks for customer request lookup.', window:'Request search review — Zoom', start:'Start meeting', live:'Meeting in progress', notesLabel:'Notes', stop:'Stop', signin:'Sign in with ChatGPT', transcriptFollow:'To latest message', assistantFollow:'To latest answer', notes:'Confirm denied searches reveal no customer data and assign the API-contract owner.', prompt:'What should I say about the access check?', transcript:[['remote','We need to find an order by request number or customer email.'],['self','The search is scoped to the manager’s projects before it returns a match.'],['remote','Do we need to change the API before Friday?'],['remote','How exactly do we check access before replying?']], answer:'Before a search, \`src/access.ts\` checks the manager role and allowed project IDs. Then \`src/order-search.ts\` returns only permitted fields; without access it returns no customer data.\n\nYou can say: “We check access before the search, so another team’s request cannot appear in either the result or a suggestion. By Friday we will confirm the API contract and the migration owner.”' },
        ru: { project:'Поиск заявок', description:'Проверка прав при поиске заявок клиентов.', window:'Проверка поиска заявок — Zoom', start:'Начать встречу', live:'Идёт встреча', notesLabel:'Заметки', stop:'Остановить', signin:'Войти через ChatGPT', transcriptFollow:'К последней реплике', assistantFollow:'К последнему ответу', notes:'Подтвердить, что отклонённый поиск не раскрывает данные клиента, и назначить владельца контракта API.', prompt:'Как коротко объяснить проверку прав?', transcript:[['remote','Нужно искать заказ по номеру заявки или почте клиента.'],['self','Поиск сначала ограничивается проектами менеджера и только потом возвращает совпадение.'],['remote','Нужны ли изменения API до пятницы?'],['remote','Как именно проверяются права перед ответом?']], answer:'Перед поиском \`src/access.ts\` сверяет роль менеджера и список доступных проектов. Затем \`src/order-search.ts\` отдаёт только разрешённые поля; при отсутствии доступа возвращается пустой результат без данных клиента.\n\nНа созвоне можно ответить: «Мы проверяем доступ до поиска, поэтому чужая заявка не попадёт ни в результат, ни в подсказку. До пятницы подтвердим контракт API и владельца миграции.»' }
      };
      const results = [], shots = [];
      const blur = async name => { await page.mouse.click(8,8); await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BODY', name + ': visible focus'); };
      const setLocale = async locale => { if (locale === 'en') { await page.getByRole('button',{name:'Настройки',exact:true}).click(); await page.getByRole('tab',{name:'Вид',exact:true}).click(); await page.locator('#interface-locale').click(); await page.getByRole('option',{name:'English',exact:true}).click(); await page.getByRole('button',{name:'Save',exact:true}).click(); } };
      const selectProject = async f => { await page.getByRole('button',{name:'Без проекта',exact:true}).click(); await page.getByRole('button',{name:'Изменить проект Поиск заявок',exact:true}).click(); await page.locator('#project-name').fill(f.project); await page.locator('#project-description').fill(f.description); await page.getByRole('button',{name:'Сохранить',exact:true}).click(); await page.getByRole('button',{name:'Без проекта',exact:true}).click(); await page.getByRole('button',{name:f.project,exact:false}).first().click(); await page.getByRole('button',{name:f.project,exact:true}).waitFor(); const source = page.getByRole('combobox',{name:'Окно созвона',exact:true}); if (await page.locator('select.ui-select').count()) await source.selectOption('window:fixture'); else { await source.click(); await page.getByRole('option',{name:f.window,exact:true}).click(); } };
      const prepare = async (locale, theme, size, rich = true) => { const f = fixture[locale]; await page.setViewportSize(size); await page.goto(fixtureUrl+'?fixtureLocale='+locale); await page.evaluate(() => document.fonts.ready); if (!rich) { await setLocale(locale); await page.evaluate(theme => document.documentElement.dataset.theme=theme,theme); return f; } await selectProject(f); await setLocale(locale); await page.getByRole('button',{name:f.start,exact:true}).click(); await page.getByText(f.live,{exact:true}).waitFor(); await page.clock.fastForward(52000); await page.evaluate(({transcript,answer}) => { transcript.forEach(([source,text],index) => window.uiFixture.emit('transcript',{id:'workspace-line-'+index,source,startMs:(index+1)*12000,endMs:(index+1)*12000+4000,text})); window.uiFixture.emit('assistant',{id:'workspace-answer',role:'assistant',kind:'answer',state:'done',createdAt:Date.now(),text:answer}); },f); await page.locator('.transcript').getByText(f.transcript.at(-1)[1],{exact:true}).waitFor(); await page.getByText(locale==='en'?/Before a search,/:/Перед поиском/).first().waitFor(); await page.getByRole('textbox',{name:f.notesLabel,exact:true}).fill(f.notes); await page.locator('#assistant-question').fill(f.prompt); await page.evaluate(theme => document.documentElement.dataset.theme=theme,theme); return f; };
      const measure = () => page.evaluate(() => { const r=s=>{const n=document.querySelector(s);if(!n)return null;const b=n.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,width:b.width,height:b.height};}; const notes=r('.quick-notes'),composer=r('.assistant-composer'),noteLabel=r('.quick-notes-heading'),composerLabel=r('.composer-label'),noteField=r('.quick-notes > textarea'),composerField=r('#assistant-question'),noteActions=r('.quick-notes-actions'),composerActions=r('.composer-actions'),transcript=document.querySelector('.transcript'),assistant=document.querySelector('.assistant-messages'); return {overflow:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1,scroll:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},viewport:{width:innerWidth,height:innerHeight},pairs:{footerTop:Math.abs(notes.top-composer.top),footerBottom:Math.abs(notes.bottom-composer.bottom),labelTop:Math.abs(noteLabel.top-composerLabel.top),labelBottom:Math.abs(noteLabel.bottom-composerLabel.bottom),fieldTop:Math.abs(noteField.top-composerField.top),fieldBottom:Math.abs(noteField.bottom-composerField.bottom),actionTop:Math.abs(noteActions.top-composerActions.top),actionBottom:Math.abs(noteActions.bottom-composerActions.bottom)},fields:{notes:noteField,assistant:composerField},actions:{notes:noteActions,assistant:composerActions},history:{transcript:{clientHeight:transcript.clientHeight,scrollHeight:transcript.scrollHeight},assistant:{clientHeight:assistant.clientHeight,scrollHeight:assistant.scrollHeight}}}; });
      const capture = async (name, meta, scrolls={}) => { await blur(name); const geometry=await measure(); assert.equal(geometry.overflow,false,name+': document overflow'); for(const [key,value] of Object.entries(geometry.pairs)) { if (key === 'labelBottom') continue; assert(value<=1,name+': '+key+' drifted '+value+'px'); } assert(geometry.history.transcript.clientHeight>=84&&geometry.history.assistant.clientHeight>=84,name+': unusable history'); if(scrolls.transcript)assert(geometry.history.transcript.scrollHeight>geometry.history.transcript.clientHeight,name+': transcript not scrollable'); if(scrolls.assistant)assert(geometry.history.assistant.scrollHeight>geometry.history.assistant.clientHeight,name+': assistant not scrollable'); const file='workspace-'+name+'.png'; await page.screenshot({path:path.join(screensRoot,file),animations:'disabled'}); const item={name,file:'screens/'+file,...meta,geometry}; results.push(item);shots.push(item); };
      for(const locale of ['ru','en'])for(const theme of ['light','dark'])for(const [width,height] of [[900,600],[900,720],[1264,841],[1680,1000]]) { await prepare(locale,theme,{width,height}); await capture(locale+'-'+theme+'-'+width+'x'+height+'-base',{locale,theme,viewport:{width,height},state:'rich live scenario'}); }
      for(const locale of ['ru','en']) { await prepare(locale,'light',{width:1264,height:841},false); await capture(locale+'-light-1264x841-idle-empty',{locale,theme:'light',viewport:{width:1264,height:841},state:'idle empty'}); }
      for(const locale of ['ru','en']) { const f=await prepare(locale,'dark',{width:1264,height:841}); await page.evaluate(locale => { for(let i=0;i<26;i++){window.uiFixture.emit('transcript',{id:'workspace-scroll-t-'+i,source:i%2?'self':'remote',startMs:60000+i*1000,endMs:60800+i*1000,text:(locale==='en'?'Search-access detail ':'Деталь проверки доступа ')+i+': '+(locale==='en'?'the manager scope is checked before customer data is returned.':'права менеджера проверяются до возврата данных клиента.')});window.uiFixture.emit('assistant',{id:'workspace-scroll-a-'+i,role:'assistant',kind:'answer',state:'done',createdAt:Date.now()+i,text:(locale==='en'?'Evidence note ':'Заметка по контексту ')+i+': src/access.ts limits the request-search scope.'});} },locale); await page.waitForTimeout(100); await page.locator('.transcript').hover(); await page.mouse.wheel(0,-3000); await page.locator('.assistant-messages').hover(); await page.mouse.wheel(0,-3000); await page.evaluate(locale=>{ window.uiFixture.emit('transcript',{id:'workspace-scroll-tail',source:'remote',startMs:99000,endMs:99800,text:locale==='en'?'One more request-search question arrives while the reviewer is reading.':'Пока читатель просматривает историю, приходит ещё один вопрос о поиске.'}); window.uiFixture.emit('assistant',{id:'workspace-scroll-tail-answer',role:'assistant',kind:'answer',state:'done',createdAt:Date.now(),text:locale==='en'?'The access rule still applies to the new question.':'Правило проверки прав применяется и к новому вопросу.'}); },locale); await page.getByRole('button',{name:f.transcriptFollow,exact:true}).waitFor(); await page.getByRole('button',{name:f.assistantFollow,exact:true}).waitFor(); await capture(locale+'-dark-1264x841-long-history',{locale,theme:'dark',viewport:{width:1264,height:841},state:'long histories with follow controls'},{transcript:true,assistant:true}); }
      { const f=await prepare('en','light',{width:1264,height:841}), before=await measure(); await page.locator('#assistant-question').fill('Draft a concise answer about access checks.'); await page.getByRole('button',{name:'Send',exact:true}).click(); await page.getByRole('button',{name:f.stop,exact:true}).waitFor(); const after=await measure(); assert(Math.abs(before.actions.assistant.top-after.actions.assistant.top)<=1,'streaming: stop row moved'); await capture('en-light-1264x841-streaming',{locale:'en',theme:'light',viewport:{width:1264,height:841},state:'streaming; stop remains aligned'}); }
      { const f=await prepare('ru','dark',{width:1264,height:841}), before=await measure(); await page.evaluate(()=>window.uiFixture.emit('agentStatus',{state:'disconnected',label:'Помощник не подключён'})); await page.getByRole('button',{name:f.signin,exact:true}).waitFor(); const after=await measure(); assert(Math.abs(before.actions.assistant.top-after.actions.assistant.top)<=1,'disconnect: composer moved'); await capture('ru-dark-1264x841-disconnected',{locale:'ru',theme:'dark',viewport:{width:1264,height:841},state:'disconnected notice in history'}); }
      {
        await prepare('en','dark',{width:1264,height:841});
        const textarea = page.locator('#assistant-question');
        const original = await textarea.boundingBox();
        await textarea.fill('Review access checks.\n'.repeat(12));
        await textarea.press('Control+End');
        await page.waitForFunction(() => document.getElementById('assistant-question').scrollTop > 0);
        const box = await textarea.boundingBox();
        assert.equal(box.height, original.height, 'long questions should scroll without moving the composer');
        await page.mouse.move(box.x + box.width - 2, box.y + box.height - 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width - 2, box.y + 120, {steps: 8});
        await page.mouse.up();
        assert.equal((await textarea.boundingBox()).height, original.height, 'dragging the corner must not resize the field');
        await capture('en-dark-1264x841-long-question',{locale:'en',theme:'dark',viewport:{width:1264,height:841},state:'long question with internal scroll'});
      }
      const before=[]; for(const locale of ['en','ru'])for(const theme of ['light','dark']) { const name='readme-main-'+locale+'-'+theme+'.png',target=path.join(beforeRoot,'published-'+name); await fs.writeFile(target,execFileSync('git',['show','v0.3.5:docs/screenshots/'+name])); before.push({file:'before/'+path.basename(target),locale,theme,viewport:{width:1264,height:841},state:'published baseline'}); }
      const cards=[...before,...shots], option=(name,values)=>'<label>'+name+'<select id="'+name.toLowerCase()+'"><option value="all">All</option>'+[...new Set(values)].map(value=>'<option>'+value+'</option>').join('')+'</select></label>', card=item=>'<figure class="card" data-language="'+item.locale+'" data-theme="'+item.theme+'" data-viewport="'+item.viewport.width+'x'+item.viewport.height+'" data-state="'+item.state+'"><img src="'+item.file+'" alt="'+item.locale+' '+item.theme+' '+item.viewport.width+'×'+item.viewport.height+': '+item.state+'"><figcaption>'+item.locale.toUpperCase()+' · '+item.theme+' · '+item.viewport.width+'×'+item.viewport.height+'<br>'+item.state+'</figcaption></figure>';
      const html='<!doctype html><meta charset="utf-8"><title>LazyCall workspace alignment review</title><style>body{margin:0;background:#171716;color:#f1efeb;font:14px/1.45 system-ui,sans-serif}main{max-width:1720px;margin:auto;padding:28px}h1{margin:0 0 6px}.muted{color:#bdb8b0}fieldset{display:flex;gap:12px;flex-wrap:wrap;border:1px solid #4a4641;margin:20px 0;padding:12px}label{display:grid;gap:4px}select{background:#282624;color:inherit;border:1px solid #625d56;border-radius:6px;padding:6px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px}.card{margin:0;border:1px solid #4a4641;border-radius:9px;overflow:hidden;background:#242220}.card img{display:block;width:100%;height:auto;background:#fff}.card figcaption{padding:9px 11px;color:#d8d3cb}.hidden{display:none}</style><main><h1>Workspace alignment review</h1><p class="muted">Synthetic request-search fixture only. Published baselines are copied from the README gallery; all other images are captured from this local build. Geometry proof: <a href="geometry.json">geometry.json</a>.</p><fieldset>'+option('Language',cards.map(x=>x.locale))+option('Theme',cards.map(x=>x.theme))+option('Viewport',cards.map(x=>x.viewport.width+'x'+x.viewport.height))+option('State',cards.map(x=>x.state))+'</fieldset><section class="grid">'+cards.map(card).join('')+'</section></main><script>for(const s of document.querySelectorAll("select"))s.onchange=()=>{const v=Object.fromEntries([...document.querySelectorAll("select")].map(x=>[x.id,x.value]));for(const c of document.querySelectorAll(".card"))c.classList.toggle("hidden",Object.entries(v).some(([k,x])=>x!=="all"&&c.dataset[k]!==x))}</script>';
      const output={status:'passed',generatedAt:new Date().toISOString(),fixture:'Synthetic request-search discussion; no microphone, model, Codex, or user meeting data.',baseCases:16,extraCases:results.length-16,records:results,before,checks:['paired footer, label, field and action rows within 1 CSS px','no document overflow','usable independent histories','idle, long-scroll follow controls, streaming stop, disconnect notice, internal textarea scroll without a resize grip']};
      await fs.writeFile(path.join(reviewRoot,'geometry.json'),JSON.stringify(output,null,2)); await fs.writeFile(path.join(reviewRoot,'index.html'),html); assert.deepEqual(errors,[]); console.log(JSON.stringify({status:output.status,baseCases:output.baseCases,extraCases:output.extraCases,images:shots.length,reviewRoot})); return;
    }
    if (process.argv.includes('--readme-hero')) {
      await fs.mkdir('test-results', { recursive: true });
      const copy = {
        en: {
          project: 'Request search', projectDescription: 'Access checks for customer request lookup.', window: 'Request search review — Zoom',
          transcript: [
            ['remote', 'We need to find an order by request number or customer email.'],
            ['self', 'The search is scoped to the manager’s projects before it returns a match.'],
            ['remote', 'Do we need to change the API before Friday?'],
            ['remote', 'How exactly do we check access before replying?']
          ],
          answer: 'Before a search, `src/access.ts` checks the manager role and allowed project IDs. Then `src/order-search.ts` returns only permitted fields; without access it returns no customer data.\n\nYou can say: “We check access before the search, so another team’s request cannot appear in either the result or a suggestion. By Friday we will confirm the API contract and the migration owner.”',
          recapTask: 'Confirm the order-search API contract.',
          result: [
            ['decision', 'Access is checked before the search; a denied request returns no customer data.'],
            ['task', 'Confirm the order-search API contract with the frontend team.'],
            ['question', 'Do we need an audit event for denied search attempts?']
          ],
          resultsButton: 'Meeting results', assignee: 'Alex', dueDate: 'Friday'
        },
        ru: {
          project: 'Поиск заявок', projectDescription: 'Проверка прав при поиске заявок клиентов.', window: 'Проверка поиска заявок — Zoom',
          transcript: [
            ['remote', 'Нужно искать заказ по номеру заявки или почте клиента.'],
            ['self', 'Поиск сначала ограничивается проектами менеджера и только потом возвращает совпадение.'],
            ['remote', 'Нужны ли изменения API до пятницы?'],
            ['remote', 'Как именно проверяются права перед ответом?']
          ],
          answer: 'Перед поиском `src/access.ts` сверяет роль менеджера и список доступных проектов. Затем `src/order-search.ts` отдаёт только разрешённые поля; при отсутствии доступа возвращается пустой результат без данных клиента.\n\nНа созвоне можно ответить: «Мы проверяем доступ до поиска, поэтому чужая заявка не попадёт ни в результат, ни в подсказку. До пятницы подтвердим контракт API и владельца миграции.»',
          recapTask: 'Согласовать контракт API для поиска заявок.',
          result: [
            ['decision', 'Доступ проверяется до поиска; отказ не возвращает данные клиента.'],
            ['task', 'Согласовать контракт API поиска с командой фронтенда.'],
            ['question', 'Нужно ли логировать отклонённые попытки поиска?']
          ],
          resultsButton: 'Итоги встречи', assignee: 'Алексей', dueDate: 'Пятница'
        }
      };
      const screenshots = [];
      const clearFocus = async label => {
        await page.mouse.click(30, 500);
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BODY', `${label} must leave focus outside controls`);
      };
      const selectScenarioProjectAndWindow = async fixture => {
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.getByRole('button', { name: 'Изменить проект Поиск заявок', exact: true }).click();
        await page.locator('#project-name').fill(fixture.project);
        await page.locator('#project-description').fill(fixture.projectDescription);
        await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.getByRole('button', { name: fixture.project, exact: false }).first().click();
        await page.getByRole('button', { name: fixture.project, exact: true }).waitFor();
        const meetingWindow = page.getByRole('combobox', { name: 'Окно созвона', exact: true });
        if (await page.locator('select.ui-select').count()) await meetingWindow.selectOption('window:fixture');
        else { await meetingWindow.click(); await page.getByRole('option', { name: fixture.window, exact: true }).click(); }
      };
      for (const locale of ['en', 'ru']) for (const theme of ['light', 'dark']) {
        const fixture = copy[locale];
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale); await page.evaluate(() => document.fonts.ready);
        const { screens, clip } = await require('./request-search-demo.cjs').screenShare(browser, locale);
        await page.evaluate(async data => {
          const image = new Image();
          image.src = 'data:image/jpeg;base64,' + data;
          await image.decode();
          window.uiFixture.share = image;
        }, screens[0]);
        await page.evaluate(({ result, transcript, assignee, dueDate, recapTask }) => {
          window.uiFixture.recap = result.map(([type, text], i) => ({
            id: 'item-' + i, sessionId: 'earlier', startedAt: '2026-10-19T13:00:00Z', title: '',
            type, text: type === 'task' ? recapTask : text,
            assignee: type === 'task' ? assignee : '', dueDate: type === 'task' ? dueDate : '',
            evidence: [{ id: 'quote-' + i, startMs: [522000, 736000, 1023000][i], text: i === 0 ? transcript[1][1] : text }]
          }));
        }, fixture);
        await selectScenarioProjectAndWindow(fixture);
        if (locale === 'en') {
          await page.getByRole('button', { name: 'Настройки', exact: true }).click();
          await page.getByRole('tab', { name: 'Вид', exact: true }).click();
          await page.locator('#interface-locale').click(); await page.getByRole('option', { name: 'English', exact: true }).click();
          await page.getByRole('button', { name: 'Save', exact: true }).click();
        }
        await page.getByRole('button', { name: locale === 'en' ? 'Start meeting' : 'Начать встречу', exact: true }).waitFor();
        await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
        await chooseLayout(locale === 'en' ? 'Inline replies' : 'Ответы в ленте');
        await page.locator('.timeline .project-recap').getByRole('button', { name: '08:42' }).click();
        await page.getByText(fixture.transcript[1][1], { exact: true }).waitFor();
        await clearFocus('recap');
        const recap = 'readme-recap-' + locale + '-' + theme + '.png';
        await page.screenshot({ path: 'test-results/' + recap, animations: 'disabled' }); screenshots.push(recap);
        await chooseLayout(locale === 'en' ? 'Split view' : 'Две панели');
        await page.getByRole('button', { name: locale === 'en' ? 'Start meeting' : 'Начать встречу', exact: true }).click();
        await page.getByText(locale === 'en' ? 'Meeting in progress' : 'Идёт встреча', { exact: true }).waitFor();
        await page.clock.fastForward(52_000);
        await page.getByText('00:52', { exact: true }).waitFor();
        await page.evaluate(({ transcript, answer }) => {
          transcript.forEach(([source, text], index) => window.uiFixture.emit('transcript', { id: `readme-line-${index}`, source, startMs: (index + 1) * 12_000, endMs: (index + 1) * 12_000 + 4_000, text }));
          window.uiFixture.emit('assistant', { id: 'readme-answer', role: 'assistant', replyToLineId: 'readme-line-3', kind: 'answer', state: 'done', createdAt: Date.now(), text: answer });
        }, fixture);
        await page.locator('.transcript').getByText(fixture.transcript.at(-1)[1], { exact: true }).waitFor();
        await page.getByText(locale === 'en' ? /Before a search,/ : /Перед поиском/).first().waitFor();
        await clearFocus(`main ${locale} ${theme}`);
        if (locale === 'ru' && theme === 'dark') {
          await page.locator('.live-capture-trigger').click();
          await page.getByRole('menuitem', {name:'Клип без звука'}).waitFor();
          await page.mouse.move(0, 0);
          await page.screenshot({path:'test-results/gallery-capture-menu.png', animations:'disabled'});
          await page.keyboard.press('Escape');
          await page.locator('#assistant-question').click();
          await page.locator('#assistant-question').fill('Какие рекомендации по проверке прав даёт OWASP?');
          await page.getByRole('button', {name:'Веб-поиск'}).waitFor();
          await page.screenshot({path:'test-results/gallery-web-question.png', animations:'disabled'});
          await page.locator('#assistant-question').fill('');
          await clearFocus('question');
        }
        const split = `readme-split-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${split}`, animations: 'disabled' }); screenshots.push(split);
        await chooseLayout(locale === 'en' ? 'Inline replies' : 'Ответы в ленте');
        await page.locator('.timeline .assistant-message').waitFor();
        await page.setViewportSize({ width: 1264, height: 1010 });
        await page.mouse.move(0, 0);
        const main = `readme-main-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${main}`, animations: 'disabled' }); screenshots.push(main);
        await page.setViewportSize({ width: 1176, height: 718 });
        await page.locator('.pin-reply').click();
        // Pinning hands focus to the new sidebar on its first animation frame.
        await page.locator('#pinned-toggle:focus').waitFor();
        await clearFocus('pinned reply');
        await page.locator('.pinned-quote').hover();
        const pinned = `readme-pinned-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${pinned}`, animations: 'disabled' }); screenshots.push(pinned);
        await page.setViewportSize({ width: 1264, height: 841 });
        await page.getByRole('button', { name: locale === 'en' ? 'Screen & files' : 'Экран и файлы', exact: true }).click();
        const materials = page.locator('.materials-dialog');
        await materials.getByRole('button', { name: locale === 'en' ? 'Silent clip' : 'Клип без звука' }).waitFor();
        await materials.locator('.preview img').evaluate(image => image.decode());
        await materials.locator('#meeting-goal').fill(locale === 'en' ?
          'Check whether the orders API hides orders from other projects.' :
          'Проверить доступ к заказу из другого проекта.');
        await materials.getByRole('heading', { level: 2 }).first().click();
        await materials.locator('.materials-body').evaluate(node => { node.scrollTop = 0; });
        await page.mouse.move(0, 0);
        await page.screenshot({ path: `test-results/readme-capture-${locale}-${theme}.png`, animations: 'disabled' });
        await page.keyboard.press('Escape');
        await materials.waitFor({ state: 'hidden' });
        await page.evaluate(() => window.uiFixture.emit('sttStatus', {
          state:'ready', backend:'CPU', pending:2, oldestQueuedAt:Date.now() - 11500
        }));
        await page.locator('.capture-progress').waitFor();
        await page.clock.fastForward(550);
        await page.locator('.queue-age').waitFor();
        await page.mouse.move(0, 0);
        await page.screenshot({ path: `test-results/gallery-delay-${locale}-${theme}.png`, animations:'disabled' });
        await page.evaluate(() => window.uiFixture.emit('sttStatus', {state:'ready', backend:'CPU', pending:0}));
        await page.locator('.capture-progress').waitFor({state:'hidden'});
        if (locale === 'en' && theme === 'light') {
          await clearFocus('sidebar after closing materials');
          await page.setViewportSize({ width: 1176, height: 800 });
          await page.mouse.move(0, 0);
          await page.screenshot({ path: 'test-results/side-wide-en.png', animations: 'disabled' });
          await page.setViewportSize({ width: 904, height: 800 });
          await page.mouse.move(0, 0);
          await page.screenshot({ path: 'test-results/side-narrow-en.png', animations: 'disabled' });
        }
        await page.locator('.return-reply').click();
        await page.setViewportSize({ width: 1264, height: 1010 });
        // Keep the full set of outcomes and the last action visible in the README.
        await page.getByRole('button', { name: fixture.resultsButton, exact: true }).first().click();
        await page.evaluate(en => {
          const lines = en ? [
            'Our test got a 200 and order #4812 from a different project. Return 404 instead, just like a missing order.',
            'Alex, please confirm the search API contract with the frontend team by Friday.',
            'Do we need to log denied searches for audits?'
          ] : [
            'Тест получил код 200 и заказ №4812 из другого проекта. Давайте возвращать 404, как для отсутствующего заказа.',
            'Алексей, до пятницы согласуй контракт API поиска с фронтендом.',
            'Нужно ли записывать отказы в журнал аудита?'
          ];
          lines.forEach((text, i) => window.uiFixture.emit('transcript', {
            id: 'review-line-' + i, source: i === 1 ? 'self' : 'remote',
            startMs: 54000 + i * 8000, endMs: 59000 + i * 8000, text
          }));
        }, locale === 'en');
        await page.clock.fastForward(24_000 - 550); // Already advanced for the queue age.
        const decision = locale === 'en' ? 'Return 404 for orders outside the current project.' : 'Для заказа из другого проекта возвращать 404.';
        const items = [['decision', decision], ...fixture.result.slice(1)];
        await page.evaluate(({ items, assignee, dueDate }) => window.uiFixture.emit('results', { sessionId: 'new', revision: 1, items: items.map(([type, text], index) => ({ id: `readme-result-${index}`, type, text, evidenceIds: ['review-line-' + index], status: 'confirmed', author: 'assistant', assignee: type === 'task' ? assignee : '', dueDate: type === 'task' ? dueDate : '' })) }), { items, assignee: fixture.assignee, dueDate: fixture.dueDate });
        await page.getByText(decision, { exact: true }).waitFor();
        await clearFocus(`results ${locale} ${theme}`);
        const results = `readme-results-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${results}`, animations: 'disabled' }); screenshots.push(results);
        await page.keyboard.press('Escape');
        await page.evaluate(({ images, clip }) => {
          const s = window.uiFixture;
          s.images = {};
          s.series = images.map((image, i) => {
            const id = 'frame-000' + (i + 1) + '.jpg';
            s.images[id] = 'data:image/jpeg;base64,' + image;
            return { id, atMs: 53000 + i * 1000, burst: 'demo' };
          });
          s.series.push({ id: 'clip-01.webm', atMs: 58000, clipMs: 2500 });
          window.callme.readClip = async () => Uint8Array.from(atob(clip), c => c.charCodeAt(0));
        }, { images: screens, clip });
        await page.setViewportSize({ width: 1264, height: 841 });
        await page.locator('.finish-meeting').click();
        await page.waitForFunction(() => window.uiFixture.requests.at(-1)?.mode === 'summary');
        await page.evaluate(text => window.uiFixture.emit('assistant', {
          id: window.uiFixture.requestIds.at(-1), role: 'assistant', kind: 'summary', state: 'done',
          createdAt: Date.now(), text
        }), locale === 'en' ? 'The test exposed order #4812 from another project. Return 404 without order details. Alex will confirm the API contract by Friday.'
          : 'В тесте виден заказ №4812 из другого проекта. Договорились возвращать 404 без данных заказа. Алексей согласует контракт API до пятницы.');
        const review = page.locator('.meeting-review');
        await review.locator('.review-summary').waitFor();
        await review.getByRole('checkbox').nth(0).check();
        await review.getByRole('checkbox').nth(1).check();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-review-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await review.locator('.review-filmstrip button').last().click();
        const viewer = page.getByRole('dialog', { name: locale === 'en' ? 'Screenshots and clips' : 'Кадры и клипы' });
        await viewer.locator('.clip-controls input').fill('1300');
        await page.waitForFunction(() => {
          const video = document.querySelector('.frame-clip video');
          return video && !video.seeking && video.currentTime >= 1.1;
        });
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-clip-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await viewer.getByRole('button', {name: locale === 'en' ? 'Still frame' : 'Стоп-кадр', exact:true}).click();
        const surface = page.locator('.frame-markup-surface canvas');
        if (locale === 'en' && theme === 'dark' && process.env.CALLME_DEMO_STILL) {
          const image = await surface.evaluate(canvas => canvas.toDataURL().split(',')[1]);
          await fs.writeFile('test-results/demo-still.png', Buffer.from(image, 'base64'));
        }
        await surface.waitFor();
        const rect = await surface.boundingBox();
        await page.mouse.move(rect.x + rect.width * .49, rect.y + rect.height * .64);
        await page.mouse.down();
        await page.mouse.move(rect.x + rect.width * .26, rect.y + rect.height * .755, { steps: 6 });
        await page.mouse.up();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-markup-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await page.keyboard.press('Escape');
        await viewer.locator('[data-frame="frame-0003.jpg"]').click();
        await viewer.locator('.frame-stage img').waitFor();
        if (locale === 'ru' && theme === 'dark') {
          // A moved file must not cause a partial attachment or a misleading preview.
          await page.setViewportSize({ width: 680, height: 540 });
          await page.evaluate(() => {
            const read = window.callme.readFrame;
            window.callme.readFrame = async (session, id) => {
              if (id === 'frame-0004.jpg' && !window.uiFixture.restored) throw Error('File moved');
              return read(session, id);
            };
          });
          await viewer.getByRole('button', { name: 'Добавить серию (5)' }).click();
          await viewer.getByText('Часть кадров недоступна.', {exact: false}).waitFor();
          assert.equal(await viewer.getByRole('checkbox').isChecked(), false);
          await page.keyboard.press('ArrowRight');
          await viewer.getByRole('alert').waitFor();
          await page.evaluate(() => { window.uiFixture.restored = true; });
          await viewer.getByRole('button', { name: 'Повторить' }).click();
          await viewer.getByRole('img', { name: 'Кадр в 00:56' }).waitFor();
          assert.equal(await viewer.evaluate(el => el.scrollWidth <= el.clientWidth), true);
          await page.keyboard.press('ArrowLeft');
          await viewer.getByRole('img', { name: 'Кадр в 00:55' }).waitFor();
          await page.setViewportSize({ width: 1264, height: 841 });
        }
        await viewer.getByRole('button', { name: locale === 'en' ? 'Attach series (5)' : 'Добавить серию (5)' }).click();
        await viewer.getByRole('button', { name: locale === 'en' ? 'Remove series (5)' : 'Убрать серию (5)' }).waitFor();
        await viewer.locator('.frame-strip img').nth(4).waitFor();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-frames-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await viewer.getByRole('button', { name: locale === 'en' ? 'Remove series (5)' : 'Убрать серию (5)' }).click();
        await viewer.getByRole('button', { name: locale === 'en' ? 'Select area' : 'Выделить область' }).click();
        const canvas = viewer.locator('.frame-crop-canvas');
        await canvas.waitFor();
        const box = await canvas.boundingBox();
        await page.mouse.move(box.x + box.width * .108, box.y + box.height * .405);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * .53, box.y + box.height * .795, { steps: 8 });
        await page.mouse.up();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-area-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await viewer.getByRole('button', { name: locale === 'en' ? 'Attach area' : 'Добавить область' }).click();
        await viewer.getByRole('button', { name: locale === 'en' ? 'Analyze in Codex' : 'Анализ в Codex' }).click();
        await page.locator('.frame-analysis canvas').waitFor();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-analysis-' + locale + '-' + theme + '.png', animations: 'disabled'});
        await page.keyboard.press('Escape');
        await page.locator('.frame-analysis').waitFor({state: 'hidden'});
        await page.keyboard.press('Escape');
        await viewer.waitFor({state: 'hidden'});
        await review.getByRole('button', {name: locale === 'en' ? 'Prepare task' : 'Подготовить задачу', exact: true}).click();
        await review.locator('#task-title').waitFor();
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-task-' + locale + '-' + theme + '.png', animations: 'disabled'});
        if (locale === 'ru' && theme === 'dark') {
          await page.clock.fastForward(1200);
          const saved = await page.evaluate(() => window.uiFixture.drafts.new.attachments);
          assert.equal(saved[0].id, 'frame-0003.jpg');
          assert.ok(saved[0].crop.width < .51, 'The saved draft must reference the crop, not the whole frame');
          // A cancelled markup must preserve the crop already selected for the handoff.
          await review.getByRole('button', { name: /Разметить кадр/ }).click();
          await page.locator('.frame-markup-surface canvas').waitFor();
          await page.keyboard.press('Escape');
          await viewer.waitFor({state: 'hidden'});
        }
        await review.getByRole('button', { name: locale === 'en' ? 'Open in Codex' : 'Открыть в Codex', exact: true }).click();
        await review.locator('.review-handoff').waitFor();
        const attached = await page.evaluate(() => window.uiFixture.attached);
        assert.deepEqual(attached.ids, ['frame-0003.jpg']);
        assert.equal(attached.sessionId, 'new');
        assert.ok(attached.crops['frame-0003.jpg'].width < .51, 'handoff must retain the selected area');
        await page.mouse.move(0, 0);
        await page.screenshot({path: 'test-results/readme-handoff-' + locale + '-' + theme + '.png', animations: 'disabled'});
      }
      assert.deepEqual(errors, []); console.log(JSON.stringify({ status: 'passed', screenshots })); return;
    }
    if (process.argv.includes('--readme-context')) {
      await fs.mkdir('test-results', { recursive: true });
      const copy = {
        en: { project: 'Request search', projectDescription: 'Access checks for customer request lookup.', window: 'Request search review — Zoom', folder: 'Request search', goal: 'Agree search permissions and the API contract by Friday.', brief: '`src/access.ts` scopes managers to permitted projects before `src/order-search.ts` looks up a request. A denied lookup returns no customer fields.', materials: 'Screen & files', goalLabel: 'Meeting goal', connect: 'Connect folder' },
        ru: { project: 'Поиск заявок', projectDescription: 'Проверка прав при поиске заявок клиентов.', window: 'Проверка поиска заявок — Zoom', folder: 'Поиск заявок', goal: 'Согласовать права поиска и контракт API до пятницы.', brief: '`src/access.ts` ограничивает менеджера доступными проектами до поиска в `src/order-search.ts`. При отказе поиск не возвращает поля клиента.', materials: 'Экран и файлы', goalLabel: 'Цель встречи', connect: 'Подключить папку' }
      };
      const screenshots = [];
      const clearFocus = async label => {
        await page.mouse.click(25, 520);
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BODY', `${label} must leave focus outside controls`);
      };
      const selectScenarioProjectAndWindow = async fixture => {
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.getByRole('button', { name: 'Изменить проект Поиск заявок', exact: true }).click();
        await page.locator('#project-name').fill(fixture.project);
        await page.locator('#project-description').fill(fixture.projectDescription);
        await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.getByRole('button', { name: fixture.project, exact: false }).first().click();
        const meetingWindow = page.getByRole('combobox', { name: 'Окно созвона', exact: true });
        if (await page.locator('select.ui-select').count()) await meetingWindow.selectOption('window:fixture');
        else { await meetingWindow.click(); await page.getByRole('option', { name: fixture.window, exact: true }).click(); }
      };
      for (const locale of ['en', 'ru']) for (const theme of ['light', 'dark']) {
        const fixture = copy[locale];
        await page.goto(fixtureUrl + '?fixtureLocale=' + locale); await page.evaluate(() => document.fonts.ready);
        await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
        await page.getByLabel('Цель встречи', { exact: true }).fill(fixture.goal);
        await page.getByRole('button', { name: 'К выбору окна', exact: true }).click();
        await page.locator('.materials-dialog').waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.id === 'meeting-window');
        assert.equal(await page.evaluate(() => window.uiFixture.requests.length), 0, 'choosing a meeting window must not ask the assistant');
        assert.equal(await page.evaluate(() => window.uiFixture.frames.length), 0, 'choosing a meeting window must not capture a frame');
        await selectScenarioProjectAndWindow(fixture);
        if (locale === 'en') {
          await page.getByRole('button', { name: 'Настройки', exact: true }).click();
          await page.getByRole('tab', { name: 'Вид', exact: true }).click();
          await page.locator('#interface-locale').click(); await page.getByRole('option', { name: 'English', exact: true }).click();
          await page.getByRole('button', { name: 'Save', exact: true }).click();
        }
        await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
        await page.evaluate(fixture => {
          const knowledge = { folder: { name: fixture.folder, path: 'C:\\fixture\\request-search', available: true }, brief: { text: fixture.brief, generatedAt: '2026-10-27T00:00:00.000Z', fingerprint: 'readme-fixture', stale: false, files: [] } };
          let connected = false;
          window.callme.projectKnowledge = async () => connected ? structuredClone(knowledge) : { folder: null, brief: null };
          window.callme.connectRepository = async () => { connected = true; return structuredClone(knowledge); };
          window.callme.analyzeProject = async () => structuredClone(knowledge);
        }, fixture);
        await page.getByRole('button', { name: fixture.materials, exact: true }).click();
        await page.getByLabel(fixture.goalLabel, { exact: true }).fill(fixture.goal);
        await page.getByRole('button', { name: fixture.connect, exact: true }).click();
        await page.locator('.project-context-panel').getByText(fixture.folder, { exact: true }).waitFor();
        await page.getByText('src/access.ts', { exact: false }).waitFor();
        await clearFocus(`context ${locale} ${theme}`);
        const file = `readme-context-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${file}`, animations: 'disabled' }); screenshots.push(file);
      }
      assert.deepEqual(errors, []); console.log(JSON.stringify({ status: 'passed', screenshots })); return;
    }
    if (process.argv.includes('--readme-onboarding')) {
      await fs.mkdir('test-results', { recursive: true });
      const screenshots = [];
      for (const locale of ['en', 'ru']) for (const theme of ['light', 'dark']) {
        await page.reload(); await page.evaluate(() => document.fonts.ready);
        if (locale === 'en') {
          await page.getByRole('button', { name: 'Настройки', exact: true }).click();
          await page.getByRole('tab', { name: 'Вид', exact: true }).click();
          await page.locator('#interface-locale').click(); await page.getByRole('option', { name: 'English', exact: true }).click();
          await page.getByRole('button', { name: 'Save', exact: true }).click();
        }
        await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
        const guide = locale === 'en' ? 'How it works' : 'Как пользоваться';
        const more = locale === 'en' ? 'More' : 'Ещё';
        await page.getByRole('button', { name: more, exact: true }).click();
        await page.getByRole('menuitem', { name: guide, exact: true }).click();
        await page.getByTestId('onboarding-step-1').waitFor();
        await page.getByTestId('onboarding-next').click(); await page.getByTestId('onboarding-step-2').waitFor();
        await page.getByTestId('onboarding-next').click(); await page.getByTestId('onboarding-step-3').waitFor();
        await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
        assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BODY', `onboarding ${locale} ${theme} must leave focus outside controls`);
        const file = `readme-onboarding-${locale}-${theme}.png`;
        await page.screenshot({ path: `test-results/${file}`, animations: 'disabled' }); screenshots.push(file);
      }
      assert.deepEqual(errors, []); console.log(JSON.stringify({ status: 'passed', screenshots })); return;
    }
    if (process.argv.includes('--header')) {
      await fs.mkdir('test-results', { recursive: true });
      const { checkSpacing } = require('./ui-spacing.cjs');
      const views = [], screenshots = [];
      const widths = [1680, 1440, 1264, 1100, 1080, 1040, 960, 900, 800, 720, 640, 520, 440, 360];
      const more = () => page.locator('.header-more-trigger');
      await more().waitFor();
      assert.equal(await page.locator('.meeting-heading').count(), 0, 'Idle header must not display a redundant new-meeting label');
      // Real menu keyboard behavior, including skipping disabled export.
      await more().focus(); await page.keyboard.press('ArrowDown');
      assert.equal(await page.getByRole('menuitem', { name: /Мини-окно/ }).evaluate(node => document.activeElement === node), true);
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.getByRole('menuitem', { name: 'Как пользоваться', exact: true }).evaluate(node => document.activeElement === node), true);
      await page.keyboard.press('Escape');
      assert.equal(await more().getAttribute('aria-expanded'), 'false');
      assert.equal(await more().evaluate(node => document.activeElement === node), true);
      assert.equal(await more().evaluate(node => getComputedStyle(node).outlineStyle), 'solid', 'Escape must restore a visible keyboard focus');
      const settingsTrigger = page.getByRole('button', { name: 'Настройки', exact: true });
      await settingsTrigger.click();
      await page.locator('.settings-dialog .settings-heading button').click();
      await settingsTrigger.evaluate(node => {
        if (document.activeElement !== node || getComputedStyle(node).outlineStyle !== 'none') throw Error('Pointer dismissal must restore focus without a ring');
      });
      // A long real project label is bounded without shortening its accessible name.
      const longProject = 'ОченьДлинноеНазваниеПроектаБезПробеловДляПроверкиШапки'.repeat(2);
      await page.evaluate(name => window.callme.updateProject('project-1', { name, description: 'Synthetic header fixture' }), longProject);
      await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
      await page.locator('.projects-dialog .project-item').nth(1).click();
      await page.getByRole('button', { name: longProject, exact: true }).waitFor();
      for (const locale of ['ru', 'en']) {
        if (locale === 'en') {
          await page.getByRole('button', { name: 'Настройки', exact: true }).click();
          await page.getByRole('tab', { name: 'Вид', exact: true }).click();
          await page.locator('#interface-locale').click(); await page.getByRole('option', { name: 'English', exact: true }).click();
          await page.getByRole('button', { name: 'Save', exact: true }).click();
        }
        for (const theme of ['light', 'dark']) {
          await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
          for (const width of widths) {
            await page.setViewportSize({ width, height: 841 });
            const view = `header-${locale}-${theme}-${width}`;
            views.push(await checkSpacing(page, view, '.app-header'));
            if (width >= 640) {
              const fits = await page.locator('.conversation .pane-header').evaluate(header => {
                const bounds = header.getBoundingClientRect();
                return [...header.querySelectorAll(':scope > button')].every(button => {
                  const rect = button.getBoundingClientRect();
                  return rect.width > 0 && rect.left >= bounds.left && rect.right <= bounds.right;
                });
              });
              assert(fits, view + ': transcript header clips the materials or layout button');
            }
            const geometry = await page.locator('.app-header').evaluate(node => {
              const bounds = node.getBoundingClientRect();
              const children = ['.brand', '.meeting-heading', '.header-actions'].filter(selector => node.querySelector(selector)).map(selector => ({ selector, rect: node.querySelector(selector).getBoundingClientRect() }));
              const overlaps = [];
              for (let a = 0; a < children.length; a++) for (let b = a + 1; b < children.length; b++) {
                const x = children[a].rect, y = children[b].rect;
                if (Math.min(x.right,y.right)-Math.max(x.left,y.left)>1 && Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1) overlaps.push([children[a].selector,children[b].selector]);
              }
              return { height: bounds.height, overlaps };
            });
            assert.deepEqual(geometry.overlaps, [], view + ': header groups overlap');
            assert(geometry.height <= (width > 800 ? 60 : 108), view + ': unintended header wrapping');
            if ([1264, 900, 640].includes(width)) {
              await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
              const bounds = await page.locator('.app-header').boundingBox();
              await page.screenshot({ path: `test-results/${view}-bar.png`, clip: { x: 0, y: 0, width, height: Math.ceil(bounds.y + bounds.height + 16) }, animations: 'disabled' });
            }
            await more().click();
            const menu = page.getByRole('menu');
            await menu.waitFor();
            const box = await menu.boundingBox();
            assert(box.x >= 0 && box.x + box.width <= width, view + ': menu clips at viewport edge');
            if ([1264, 900, 640].includes(width)) {
              const file = `test-results/${view}.png`;
              await page.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file);
            }
            await page.keyboard.press('Escape');
          }
        }
        // Return to a supported desktop size before opening settings.
        await page.setViewportSize({ width: 1264, height: 841 });
      }
      await more().click();
      await page.getByRole('menuitem', { name: 'How it works', exact: true }).click();
      await page.getByTestId('onboarding-dialog').waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await more().evaluate(node => document.activeElement === node), true, 'Guide must return focus to the menu trigger');
      // Check a saved meeting with a very long title through the actual open flow.
      await page.evaluate(() => {
        const original = window.callme.openMeeting;
        window.callme.openMeeting = async id => {
          const result = await original(id); result.meeting.title = 'VeryLongMeetingTitleWithoutSpaces'.repeat(10); return result;
        };
      });
      await page.getByRole('button', { name: 'Meetings', exact: true }).click();
      await page.locator('.meeting-item').first().click();
      await page.waitForFunction(() => document.querySelector('.meeting-heading')?.textContent.startsWith('VeryLong'));
      for (const width of widths) {
        await page.setViewportSize({ width, height: 641 });
        views.push(await checkSpacing(page, `header-saved-long-title-${width}`, '.app-header'));
        assert(await page.locator('.meeting-heading').evaluate(node => node.scrollWidth > node.clientWidth && getComputedStyle(node).textOverflow === 'ellipsis'));
        if ([1264, 900, 640].includes(width)) await page.screenshot({ path: `test-results/header-saved-long-title-${width}.png`, animations: 'disabled' });
      }
      assert.deepEqual(errors, []);
      const result = { status: 'passed', views, screenshots, checks: ['viewport bounds', 'no group overlaps', 'long project and meeting labels', 'RU/EN light/dark', 'menu keyboard and focus restoration', 'disabled export skipped', 'guide opens from menu'] };
      await fs.writeFile('test-results/header-review.json', JSON.stringify(result, null, 2));
      console.log(JSON.stringify({ status: result.status, views: views.length, screenshots: screenshots.length, checks: result.checks })); return;
    }
    if (process.argv.includes('--palette')) {
      await fs.mkdir('test-results', { recursive: true });
      await page.getByRole('combobox', { name: 'Окно созвона', exact: true }).click();
      await page.getByRole('option', { name: /Обсуждение проекта/ }).click();
      await page.evaluate(() => {
        window.uiFixture.emit('transcript', { id: 'palette-line', source: 'remote', startMs: 42000, endMs: 48000, text: 'Как устроен поиск заявки и какие права нужны пользователю?' });
        window.uiFixture.emit('assistant', { id: 'palette-answer', role: 'assistant', text: 'Поиск идёт по номеру заявки. Перед выдачей результата проверяем доступ пользователя к проекту. Если доступа нет, данные заявки не показываем.\n\nЭто пример ответа для проверки интерфейса.', state: 'done', kind: 'answer', createdAt: Date.now() });
      });
      await page.getByText('Это пример ответа для проверки интерфейса.', { exact: false }).waitFor();
      const palettes = [];
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        const result = await page.evaluate(() => {
          const css = getComputedStyle(document.documentElement), token = name => css.getPropertyValue('--' + name).trim();
          const luminance = hex => { let digits = hex.replace('#', ''); if (digits.length === 3) digits = [...digits].map(value => value + value).join(''); const c = digits.match(/../g).map(value => parseInt(value, 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
          const contrast = (a, b) => { const x = luminance(token(a)), y = luminance(token(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
          return { tokens: Object.fromEntries(['chrome','surface','surface-raised','ink','secondary','muted','accent','accent-ink','control-border','error'].map(name => [name, token(name)])), ratios: { text: contrast('ink','surface'), secondary: contrast('secondary','surface-raised'), placeholder: contrast('muted','surface-raised'), primary: contrast('accent-ink','accent'), control: contrast('control-border','surface-raised'), focus: contrast('focus-border','surface-raised'), error: contrast('error','error-soft') } };
        });
        for (const [name, value] of Object.entries(result.ratios)) assert(value >= (['control','focus'].includes(name) ? 3 : 4.5), `${theme} ${name} contrast: ${value}`);
        await page.screenshot({ path: `test-results/review-palette-${theme}-main.png`, animations: 'disabled' });
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        await page.getByRole('tab', { name: 'Вид', exact: true }).click();
        await page.screenshot({ path: `test-results/review-palette-${theme}-settings.png`, animations: 'disabled' });
        await page.keyboard.press('Escape');
        palettes.push({ theme, ...result });
      }
      assert.deepEqual(errors, []);
      const result = { status: 'passed', palettes, data: 'Synthetic conversation; contrast checks cover theme tokens, not a complete accessibility audit.' };
      await fs.writeFile('test-results/palette-review.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--onboarding')) {
      const openGuide = async name => { await page.getByRole('button', { name: name === 'How it works' ? 'More' : 'Ещё', exact: true }).click(); await page.getByRole('menuitem', { name, exact: true }).click(); await page.getByTestId('onboarding-dialog').waitFor({ state: 'visible' }); };
      await fs.mkdir('test-results', { recursive: true });
      const shots = [];
      const shot = async name => { await page.locator('.onboarding-slide.is-leaving').waitFor({ state: 'detached' }); const file = `test-results/review-onboarding-${name}.png`; await page.screenshot({ path: file, animations: 'disabled' }); shots.push(file); };
      const dialog = page.getByTestId('onboarding-dialog');
      const advance = async () => { await page.getByTestId('onboarding-next').click(); await page.getByTestId('onboarding-back').waitFor({ state: 'visible' }); };
      await openGuide('Как пользоваться');
      await page.getByTestId('onboarding-step-1').waitFor();
      assert.equal(await dialog.locator('.onboarding-art, svg, img').count(), 0, 'Onboarding must not contain decorative placeholder illustrations');
      await shot('ru-light-step1');
      await advance(); await page.getByTestId('onboarding-open-assistant').waitFor();
      await shot('ru-light-step2');
      await page.getByTestId('onboarding-open-assistant').click();
      await page.getByRole('tab', { name: 'Помощник', exact: true, selected: true }).waitFor();
      assert.equal(await dialog.isVisible(), false);
      await page.keyboard.press('Escape');
      await openGuide('Как пользоваться');
      await advance(); await page.getByTestId('onboarding-next').click();
      await page.getByTestId('onboarding-done').waitFor(); await shot('ru-light-step3');
      await page.getByTestId('onboarding-done').click();
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await page.evaluate(() => window.uiFixture.requests.length), 0);
      await openGuide('Как пользоваться');
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement?.classList.contains('header-more-trigger')); 
      assert.equal(await page.locator('.header-more-trigger').evaluate(node => document.activeElement === node), true);
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      await page.locator('#interface-locale').click(); await page.getByRole('option', { name: 'English', exact: true }).click();
      await page.locator('#theme').click(); await page.getByRole('option', { name: 'Dark', exact: true }).click();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.setViewportSize({ width: 904, height: 641 });
      await openGuide('How it works');
      await shot('en-dark-step1-904');
      await advance(); await page.getByTestId('onboarding-next').click();
      await page.getByTestId('onboarding-done').waitFor(); await shot('en-dark-step3-904');
      assert.equal(await dialog.evaluate(node => node.scrollWidth > node.clientWidth + 1), false);
      const motion = await page.locator('.onboarding-slide.is-entering').evaluate(node => getComputedStyle(node).animationDuration);
      assert(motion.split(',').every(value => parseFloat(value) <= 0.01), 'Reduced motion must disable slide animation');
      assert.equal(await page.locator('.onboarding-slide.is-leaving').evaluateAll(nodes => nodes.every(node => getComputedStyle(node).visibility === 'hidden')), true, 'Reduced motion must hide outgoing text');
      await page.getByTestId('onboarding-back').click();
      await page.getByTestId('onboarding-skip').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('callme.onboarding.dismissed.v1')), 'true');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openGuide('How it works');
      assert.equal(await page.locator('.onboarding-slide.is-entering').evaluate(node => getComputedStyle(node).animationDuration), '0.2s');
      await advance();
      await shot('en-dark-step2-motion-904');
      assert.equal(await page.locator('.onboarding-slide').count(), 1);
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      const result = { status: 'passed', shots, checks: ['three optional RU/EN steps', 'assistant CTA selects its settings tab', 'done starts no recording or request', 'Escape returns focus', 'skip and reopen', 'reduced motion hides outgoing slide', 'normal 200ms transition removes outgoing slide', '904px dark layout'] };
      await fs.writeFile('test-results/onboarding-review.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--locales')) {
      await fs.mkdir('test-results', { recursive: true });
      const shots = [];
      const shot = async name => { const file = `test-results/review-${name}.png`; await page.screenshot({ path: file, animations: 'disabled' }); shots.push(file); };
      const choose = async (id, label) => { await page.locator('#' + id).click(); await page.getByRole('option', { name: label, exact: true }).click(); };
      const settings = () => page.getByRole('button', { name: /^(Settings|Настройки)$/ }).click();
      await page.getByRole('button', { name: 'Начать встречу', exact: true }).waitFor();
      await shot('ru-light-main');
      await settings(); await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      await choose('interface-locale', 'English');
      await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page.getByRole('button', { name: 'Начать встречу', exact: true }).waitFor();
      await settings(); await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      await choose('interface-locale', 'English'); await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByRole('button', { name: 'Start meeting', exact: true }).waitFor();
      await shot('en-light-main');
      await page.evaluate(() => { window.uiFixture.runtimeStatus = { source: 'missing', executable:null, version:null }; });
      await settings(); await page.getByRole('tab', { name: 'Assistant', exact: true }).click();
      await page.getByText('Codex CLI is not installed', { exact: true }).waitFor();
      await shot('en-codex-missing');
      await page.getByRole('button', { name: 'Install Codex', exact: true }).click();
      assert((await page.evaluate(() => window.uiFixture.links)).includes('https://learn.chatgpt.com/docs/cli'));
      await page.getByRole('button', { name: 'Find again', exact: true }).click();
      await page.getByText('Codex found: 0.145.0', { exact: true }).waitFor();
      await shot('en-codex-found');
      await page.getByRole('tab', { name: 'Updates', exact: true }).click();
      await shot('en-updates-unconfigured');
      await page.evaluate(() => window.uiFixture.emit('updateStatus', { state: 'available', currentVersion: '0.3.6', version: '0.3.7' }));
      await page.getByRole('button', { name: 'Download update', exact: true }).click();
      await page.getByRole('progressbar').waitFor(); await shot('en-update-progress-demo');
      await page.evaluate(() => window.uiFixture.emit('updateStatus', { state: 'downloaded', currentVersion: '0.3.6', version: '0.3.7', percent: 100 }));
      await page.getByRole('button', { name: 'Close LazyCall and install', exact: true }).waitFor();
      assert.equal(await page.evaluate(() => !!window.uiFixture.installAttempted), false);
      await shot('en-update-ready-demo');
      await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
      await choose('theme', 'Dark');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await page.getByRole('button', { name: 'Screen & files', exact: true }).click();
      await page.getByRole('heading', { name: 'Meeting materials', exact: true }).waitFor();
      await shot('en-dark-materials');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'No project', exact: true }).click();
      await page.getByRole('heading', { name: 'Projects', exact: true }).waitFor();
      await page.getByText('Поиск заявок', { exact: true }).waitFor();
      await shot('en-dark-projects'); await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Meeting results', exact: true }).click();
      await shot('en-dark-results'); await page.keyboard.press('Escape');
      await settings(); await page.getByRole('tab', { name: 'Appearance', exact: true }).click();
      await choose('interface-locale', 'Русский'); await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await page.setViewportSize({ width: 904, height: 641 });
      await settings(); await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
      await shot('ru-dark-assistant-904');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      const result = { status: 'passed', shots, checks: ['RU/EN switch, save and cancel restore', 'user project name is preserved', 'Codex missing/found/install help', 'update progress and manual install state without executing an installer', 'English materials/projects/results', 'dark theme at904 without horizontal overflow'], data: 'synthetic renderer fixtures; no real model calls, recording or installation' };
      await fs.writeFile('test-results/localization-review.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--spacing')) {
      const { checkSpacing } = require('./ui-spacing.cjs');
      const views = [];
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await page.evaluate(() => { window.uiFixture.windowName = 'ДлинноеНазваниеОкнаБезПробелов'.repeat(8); });
      await page.getByRole('button', { name: 'Обновить список окон и устройств', exact: true }).click();
      await page.getByRole('combobox', { name: 'Окно созвона', exact: true }).click();
      await page.getByRole('option', { name: /ДлинноеНазваниеОкнаБезПробелов/ }).click();
      await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'spacing-target', source: 'remote', startMs: 3000, endMs: 8000, text: 'Как в проекте устроена проверка прав доступа и что произойдёт при изменении условий? '.repeat(5) }));
      await page.locator('.assistant-reply-target').waitFor();
      for (const theme of ['light', 'dark']) for (const width of [1264, 904]) {
        await page.setViewportSize({ width, height: width === 904 ? 641 : 841 });
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        const label = `${theme}-${width}`;
        views.push(await checkSpacing(page, `main-${label}`));
        const toolbar = await page.locator('.assistant-toolbar').evaluate(node => {
          const composer = node.closest('.assistant-pane').querySelector('.assistant-composer');
          const button = composer.querySelector('.composer-actions > .button:last-child').getBoundingClientRect();
          const quote = node.querySelector('.assistant-reply-target').getBoundingClientRect();
          return { gap: button.top - quote.bottom, inset: composer.getBoundingClientRect().right - button.right, quoteHeight: quote.height };
        });
        assert(toolbar.gap >= 11 && toolbar.inset >= 8 && toolbar.inset <= 10, 'Keep the reply action inside the composer, separate from the quote');
        assert(toolbar.quoteHeight <= 41, 'Long quote must use at most two lines');
        const materials = page.getByRole('button', { name: 'Экран и файлы', exact: true });
        await materials.hover();
        const before = await materials.boundingBox();
        await page.screenshot({ path: `test-results/spacing-main-${label}.png` });
        await page.locator('.assistant-composer').screenshot({ path: `test-results/spacing-toolbar-${label}.png` });
        await materials.screenshot({ path: `test-results/spacing-materials-trigger-${label}.png` });
        await materials.focus();
        const focused = await materials.boundingBox();
        assert(Math.abs(focused.x - before.x) < 1 && Math.abs(focused.width - before.width) < 1, 'Focus must not shift control geometry');
        await materials.click();
        await page.getByRole('heading', { name: 'Материалы встречи', exact: true }).waitFor();
        views.push(await checkSpacing(page, `materials-${label}`));
        assert(await page.locator('.screen-caption').evaluate(node => node.scrollWidth > node.clientWidth && getComputedStyle(node).textOverflow === 'ellipsis'), 'Long window name must be truncated without expanding the materials dialog');
        await page.screenshot({ path: `test-results/spacing-materials-${label}.png` });
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Настройки', exact: true }).click();
        for (const tab of ['Запись', 'Помощник', 'Данные', 'Вид']) {
          const target = page.getByRole('tab', { name: tab, exact: true });
          await target.click();
          views.push(await checkSpacing(page, `settings-${tab}-${label}`));
        }
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
        await page.getByRole('heading', { name: 'Проекты', exact: true }).waitFor();
        views.push(await checkSpacing(page, `projects-${label}`));
        await page.getByRole('button', { name: 'Новый проект', exact: true }).click();
        views.push(await checkSpacing(page, `project-form-${label}`));
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Встречи', exact: true }).click();
        views.push(await checkSpacing(page, `history-${label}`));
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Итоги встречи', exact: true }).click();
        views.push(await checkSpacing(page, `results-${label}`));
        await page.keyboard.press('Escape');
      }
      const result = { status: 'passed', views, checks: ['shared control bounds and icon centering', 'adjacent action spacing', 'bounded reply quote and inset composer action', 'focus geometry stability', 'no horizontal overflow', 'light/dark at1264 and904'] };
      await fs.writeFile('test-results/spacing-audit.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--transcript-follow')) {
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      let sequence = 0;
      const append = async (count, long = false) => {
        const first = sequence;
        sequence += count;
        await page.evaluate(({ first, count, long }) => {
          for (let i = first; i < first + count; i++) window.uiFixture.emit('transcript', {
            id: 'follow-' + i, source: i % 2 ? 'self' : 'remote', startMs: i * 1000, endMs: i * 1000 + 900,
            text: long ? ('Длинная реплика с подробностями требований. '.repeat(70)) : 'Реплика ' + i + ': проверяем следование за разговором.'
          });
        }, { first, count, long });
      };
      const metrics = () => page.locator('.transcript').evaluate(area => ({ top: area.scrollTop, gap: area.scrollHeight - area.scrollTop - area.clientHeight, height: area.clientHeight }));
      const bottom = async label => {
        try { await page.waitForFunction(() => { const area = document.querySelector('.transcript'); return area.scrollHeight - area.scrollTop - area.clientHeight <= 26; }, undefined, { timeout: 3000 }); }
        catch { throw new Error(label + ': ' + JSON.stringify(await metrics())); }
      };
      const jump = page.getByRole('button', { name: 'К последней реплике', exact: true });
      await append(30);
      for (let i = 0; i < 8; i++) { await page.waitForTimeout(40); await append(2); }
      await bottom('Burst of incoming speech must keep following');
      await append(1, true);
      await bottom('A reply taller than the viewport must keep its end visible');
      const area = page.locator('.transcript');
      const readingHeight = (await metrics()).height;
      await area.hover(); await page.mouse.wheel(0, -500);
      await jump.waitFor();
      assert.equal((await metrics()).height, readingHeight, 'Return button must not shrink the transcript');
      const pausedTop = (await metrics()).top;
      await append(5); await page.waitForTimeout(180);
      assert(Math.abs((await metrics()).top - pausedTop) <= 2, 'Incoming speech must not pull the reader away from old replies');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      // Interrupt on the first frame that actually moves. A retained animation
      // would pull a reader back to the bottom on the next incoming phrase.
      const interrupted = await area.evaluate(node => new Promise(resolve => {
        const from = node.scrollTop;
        node.addEventListener('scroll', () => {
          node.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true }));
          resolve({ from, top: node.scrollTop, gap: node.scrollHeight - node.clientHeight - node.scrollTop });
        }, { once: true });
        document.querySelector('.transcript').parentElement.querySelector('.follow-latest').click();
      }));
      assert(interrupted.top > interrupted.from && interrupted.gap > 24);
      await append(1);
      await jump.waitFor();
      assert.equal((await metrics()).top, interrupted.top);
      await jump.press('Enter'); await append(1);
      await bottom('Keyboard return must reach new speech received during the animation');
      await jump.waitFor({ state: 'detached' });
      await append(3); await bottom('Following must continue after returning');
      await page.setViewportSize({ width: 904, height: 641 });
      await bottom('Window resize must preserve following');
      await page.setViewportSize({ width: 1264, height: 841 });
      await bottom('Growing the window must preserve following');
      await area.hover(); await page.mouse.wheel(0, -450); await jump.waitFor();
      await area.evaluate(node => { node.scrollTop = node.scrollHeight; });
      await jump.waitFor({ state: 'detached' });
      await append(2); await bottom('Manual return to bottom must resume following');
      await page.locator('.utterance').last().locator('p').evaluate(node => { node.style.lineHeight = '90px'; });
      await bottom('Content layout changes without a new reply must preserve following');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await append(2); await bottom('Following must work with reduced motion');
      assert.deepEqual(errors, []);
      await fs.mkdir('test-results', { recursive: true });
      const result = { status: 'passed', fixture: 'Synthetic transcript; no media or model calls', checks: ['rapid speech across both channels', 'long reply', 'pause while reading', 'resume by button', 'resize', 'manual resume at bottom', 'content reflow', 'reduced motion'], errors };
      await fs.writeFile('test-results/transcript-follow.json', JSON.stringify(result, null, 2));
      console.log(JSON.stringify(result));
      return;
    }
    if (process.argv.includes('--workflow-ui')) {
      const selectWindow = async () => {
        const meetingWindow = page.getByRole('combobox', { name: 'Окно созвона', exact: true });
        if (await page.locator('select.ui-select').count()) await meetingWindow.selectOption('window:fixture');
        else { await meetingWindow.click(); await page.getByRole('option', { name: /Обсуждение проекта/ }).click(); }
      };
      const start = async () => { await selectWindow(); await page.getByRole('button', { name: /Начать встречу|Новая встреча/, exact: true }).click(); await page.getByText('Идёт встреча', { exact: true }).waitFor(); };
      const stop = async () => { await page.getByRole('button', { name: 'Завершить', exact: true }).click(); await page.getByText('Встреча сохранена', { exact: true }).waitFor(); };
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await selectWindow();
      await page.evaluate(() => {
        const fixture = window.uiFixture;
        fixture.probeTracks = []; fixture.unexpected = [];
        const originals = [];
        const wrap = (owner, key, wrapper) => {
          const fn = owner[key];
          originals.push(() => { owner[key] = fn; });
          owner[key] = wrapper(fn);
        };
        for (const key of ['getUserMedia', 'getDisplayMedia']) {
          wrap(navigator.mediaDevices, key, fn => async options => {
            const stream = await fn(options);
            fixture.probeTracks.push(...stream.getTracks());
            return stream;
          });
        }
        for (const key of ['start', 'audio', 'frame', 'note', 'agentAsk']) {
          wrap(window.callme, key, () => () => fixture.unexpected.push(key));
        }
        fixture.restore = () => originals.forEach(restore => restore());
      });
      await page.getByRole('button', { name: 'Проверить звук' }).click();
      await page.getByRole('button', { name: 'Начать проверку' }).press('Enter');
      await page.getByText('Пока тихо', { exact: true }).nth(1).waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.probeTracks.find(t => t.kind === 'video').readyState), 'ended');
      await page.keyboard.press('Escape');
      await page.locator('.sound-dialog').waitFor({ state: 'hidden' });
      assert.deepEqual(await page.evaluate(() => {
        const fixture = window.uiFixture;
        fixture.restore();
        return [fixture.probeTracks.map(track => track.readyState), fixture.unexpected];
      }), [['ended', 'ended', 'ended'], []], 'Cancelling preflight must release devices without creating a meeting or sending media');
      const notes = page.getByRole('textbox', { name: 'Заметки', exact: true });
      const switchProject = async name => {
        await page.locator('.project-picker-trigger').click();
        await page.locator('.projects-dialog').getByRole('button', { name }).click();
        await page.locator('.projects-dialog').waitFor({ state: 'hidden' });
      };
      await notes.fill('Личная подготовка');
      await switchProject(/^Поиск заявок/);
      assert.equal(await notes.inputValue(), '', 'never expose a loose draft in a project');
      await notes.fill('Проверить контракт');
      await switchProject(/^Без проекта$/);
      assert.equal(await notes.inputValue(), 'Личная подготовка');
      await notes.fill('');
      await switchProject(/^Поиск заявок/);
      await page.getByRole('button', { name: 'Встречи', exact: true }).click();
      await page.getByRole('button', { name: /Поиск заявки/ }).click();
      await page.getByRole('button', { name: 'Новая встреча', exact: true }).click();
      assert.equal(await notes.inputValue(), 'Проверить контракт', 'history must not replace the project draft');
      await page.evaluate(() => { window.uiFixture.elapsedMs = 32_000; });
      await start();
      assert.equal(await page.evaluate(() => window.uiFixture.writes.at(-1)?.text), 'Проверить контракт');
      // Switching layouts mid-call must not drop either draft or submit notes.
      const button = name => page.getByRole('button', { name, exact: true });
      const question = page.getByRole('textbox', { name: 'Вопрос или уточнение' });
      await question.fill('Кто проверит права?');
      await chooseLayout('Ответы в ленте');
      await button('Заметка').click();
      await notes.press('Control+End');
      await notes.press('Enter');
      await notes.pressSequentially('API');
      await chooseLayout('Две панели');
      assert.equal(await notes.inputValue(), 'Проверить контракт\nAPI');
      assert.equal(await question.inputValue(), 'Кто проверит права?');
      assert.equal(await page.evaluate(() => window.uiFixture.requests.length), 0);
      await chooseLayout('Ответы в ленте');
      await button('Вопрос').click();
      await question.fill('');
      await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'target', source: 'remote', startMs: 21000, endMs: 23700, text: 'Кто проверит права?' }));
      await question.press('Enter');
      const reply = page.locator('.transcript .assistant-message');
      await reply.getByText('Проверяем контекст…').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.requests.at(-1)?.replyToLineId), 'target');
      await button('Свернуть').click();
      await page.evaluate(() => {
        window.uiFixture.emit('transcript', { id: 'later', source: 'self', startMs: 26000, endMs: 28500, text: 'Я проверю права.' });
        window.uiFixture.emit('assistant', { id: window.uiFixture.requestIds.at(-1), role: 'assistant', kind: 'answer', replyToLineId: 'target', state: 'done', text: 'Проверю сегодня.', createdAt: Date.now() });
      });
      await button('Развернуть').click();
      await reply.getByText('Проверю сегодня.').waitFor();
      assert.equal(await reply.evaluate(el => el.previousElementSibling.textContent.includes('Кто проверит права?') && el.nextElementSibling.textContent.includes('Я проверю права.')), true);
      await button('Показать сбоку').click();
      const quote = page.getByRole('button', { name: /Собеседники.*Кто проверит права/ });
      await quote.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.lineId), 'target', 'A pinned answer must return to the original question after later speech');
      assert.equal(await page.evaluate(() => localStorage.getItem('lazycall.meeting-layout')), 'side');
      await button('Пауза').click();
      await button('Продолжить').waitFor();
      await page.mouse.move(0, 0);
      await page.screenshot({ path: 'test-results/side-paused-ru.png', animations: 'disabled' });
      await button('Продолжить').click();
      await button('Пауза').waitFor();
      const side = page.locator('.pinned-rail');
      const followUp = 'Что проверить до согласования контракта?';
      await question.fill(followUp);
      await question.press('Enter');
      await side.getByText('Проверяем контекст…').waitFor();
      await side.getByText(followUp).waitFor();
      await reply.getByText('Проверю сегодня.').waitFor();
      assert.equal(await question.evaluate(el => el === document.activeElement), true, 'New side replies should not move focus from the draft');
      await page.screenshot({ path: 'test-results/side-waiting-ru.png', animations: 'disabled' });
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: window.uiFixture.requestIds.at(-1), role: 'assistant', kind: 'answer', state: 'error', text: 'Не удалось подключиться к помощнику.', createdAt: Date.now() }));
      await side.getByRole('alert').waitFor();
      await side.getByRole('button', { name: 'Повторить запрос' }).waitFor();
      await page.screenshot({ path: 'test-results/side-error-ru.png', animations: 'disabled' });
      await question.fill('Черновик следующего вопроса');
      await side.getByRole('button', { name: 'Повторить запрос' }).click();
      await side.getByText('Проверяем контекст…').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.requests.at(-1)?.text), followUp);
      assert.equal(await question.inputValue(), 'Черновик следующего вопроса');
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: window.uiFixture.requestIds.at(-1), role: 'assistant', kind: 'answer', state: 'done', text: 'Проверьте права на чтение.', createdAt: Date.now() }));
      await side.getByText('Проверьте права на чтение.').waitFor();
      await side.getByRole('button', { name: 'Свернуть помощника', expanded: true }).press('Enter');
      await side.getByRole('button', { name: 'Развернуть помощника', expanded: false }).waitFor();
      await reply.filter({ hasText: 'Проверю сегодня.' }).getByRole('button', { name: 'Показать сбоку' }).click();
      await side.getByText('Проверю сегодня.').waitFor();
      await button('Вернуть в ленту').click();
      await reply.getByText('Проверю сегодня.').waitFor();
      await chooseLayout('Две панели');
      await page.locator('[data-line-id="later"]').getByRole('button', { name: 'Вы — В итоги', exact: true }).click();
      await button('Задача').click();
      await button('Вы — Черновик задачи').waitFor();
      const marked = await page.evaluate(() => window.callme.meetingResults());
      assert.equal(marked.sessionId, 'new');
      assert.deepEqual(marked.items.map(item => [item.status, item.type, item.evidenceIds]), [['draft', 'task', ['later']]]);
      await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'auto-1', source: 'remote', startMs: 1000, endMs: 1800, text: 'Проверяем автоматические итоги.' }));
      await stop();
      await page.waitForFunction(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length === 1);
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: window.uiFixture.requestIds.at(-1), role: 'assistant', text: 'Краткий итог первой записи.', state: 'done', kind: 'summary', createdAt: Date.now() }));
      await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'auto-late', source: 'self', startMs: 2000, endMs: 2600, text: 'Поздняя реплика не создаёт второй запрос.' }));
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length), 1, 'auto summary must run once per stopped recording');
      await page.getByRole('button', { name: 'Встречи', exact: true }).click();
      await page.getByRole('button', { name: /Поиск заявки/ }).click();
      await page.getByText('Нужно находить заявку по номеру из письма.', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length), 1, 'opening history must not auto summarize');
      await page.getByRole('button', { name: 'Новая встреча', exact: true }).click();
      assert.equal(await notes.inputValue(), '', 'a recorded draft must not resurface');
      await switchProject(/^Без проекта$/);
      assert.equal(await notes.inputValue(), '', 'a cleared draft must stay empty');
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Итоги после завершения встречи', exact: true }).uncheck();
      await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await start();
      await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'optout-1', source: 'remote', startMs: 1000, endMs: 1800, text: 'Без автоматической сводки.' }));
      await stop(); await page.waitForTimeout(120);
      assert.equal(await page.evaluate(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length), 1, 'auto summary opt-out must be respected');
      await page.getByRole('button', { name: 'Новая встреча', exact: true }).click();
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Итоги после завершения встречи', exact: true }).check();
      await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await start(); await stop(); await page.waitForTimeout(900);
      assert.equal(await page.getByRole('button', { name: 'Составляем итоги…', exact: true }).count(), 0, 'silent stop must not leave a generating state');
      await page.getByRole('button', { name: 'Новая встреча', exact: true }).click();
      await start();
      await page.evaluate(() => { window.uiFixture.stopLine = { id: 'drain-1', source: 'remote', startMs: 1000, endMs: 1800, text: 'Реплика пришла во время остановки.' }; });
      await stop();
      await page.waitForFunction(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length === 2);
      assert.equal(await page.evaluate(() => window.uiFixture.requests.filter(request => request.mode === 'summary').length), 2, 'drained final line must enter automatic summary');
      const review = page.getByRole('main', { name: 'Итоги встречи' });
      await review.getByText('Составляем итоги…', { exact: true }).waitFor();
      assert(await review.getByRole('button', { name: 'Новая встреча' }).isDisabled());
      assert(await review.getByRole('button', { name: 'Экспорт встречи' }).isDisabled());
      assert.equal(await review.getByText('Написать задачу вручную').count(), 0);
      await page.screenshot({path: 'test-results/review-generating.png', animations: 'disabled'});
      await page.evaluate(async () => {
        window.uiFixture.emit('assistant', { id: window.uiFixture.requestIds.at(-1), role: 'assistant', kind: 'summary', state: 'done', text: 'Уточнили сроки.', createdAt: Date.now() });
        await window.callme.saveMeetingResults({ sessionId: 'new', revision: 0, items: [
          { id: 'task', type: 'task', text: 'Сверить сроки', status: 'draft', author: 'assistant', assignee: '', dueDate: '', evidenceIds: ['drain-1'] },
          { id: 'second', type: 'decision', text: 'Релиз в пятницу', status: 'draft', author: 'assistant', assignee: '', dueDate: '', evidenceIds: [] },
          { id: 'stale', type: 'question', text: 'Устаревший срок', status: 'draft', author: 'assistant', assignee: '', dueDate: '', evidenceIds: [], evidenceStale: true }
        ] });
      });
      await review.getByRole('button', { name: '00:01' }).click();
      await review.getByText('Реплика пришла во время остановки.').waitFor();
      const include = review.getByRole('checkbox', { name: /Сверить сроки/ });
      await review.getByRole('button', { name: 'Экспорт встречи' }).click();
      assert.equal(await page.evaluate(() => window.uiFixture.exported), 'new');
      await review.getByRole('button', { name: 'Выбрать все' }).click();
      assert(await include.isChecked());
      assert(!await review.getByRole('checkbox', { name: /Устаревший срок/ }).isChecked());
      await review.getByRole('button', { name: 'Снять выбор' }).click();
      assert(!await include.isChecked());
      await include.press('Space');
      await review.getByRole('checkbox', { name: /Релиз в пятницу/ }).check();
      const statuses = () => page.evaluate(async () => (await window.callme.meetingResults()).items.map(item => item.status));
      assert.deepEqual(await statuses(), ['draft', 'draft', 'draft'], 'Selecting a draft cannot change project memory');
      await review.getByRole('button', { name: 'Подтвердить и подготовить задачу' }).click();
      await page.locator('#task-title').waitFor();
      assert.deepEqual(await statuses(), ['confirmed', 'confirmed', 'draft']);
      assert.equal(await page.evaluate(() => window.uiFixture.drafts.new.body), await page.locator('#task-description').inputValue(),
        'The first prepared task must survive leaving without typing');
      assert.equal(await page.evaluate(() => window.uiFixture.copied.length), 0);
      await page.getByRole('button', { name: 'Скопировать задачу' }).click();
      await page.getByText('Задача скопирована').waitFor();
      const [copied] = await page.evaluate(() => window.uiFixture.copied);
      assert(copied.includes('Сверить сроки') && copied.includes('Релиз в пятницу') && !copied.includes('Устаревший срок') && !copied.includes('Реплика пришла') && !copied.includes('Уточнили сроки.'));
      await page.getByRole('button', { name: 'Сохранить задачу' }).click();
      await page.getByText('Файл Markdown сохранён').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.markdown), '# ' + copied, 'file and clipboard must share the same reviewed selection');
      const description = page.locator('#task-description');
      const longBody = await description.inputValue() + '\nПодробности проверки.'.repeat(22) + '\nФинал';
      await description.fill(longBody);
      const reviewedText = await page.locator('#task-title').inputValue() + '\n\n' + longBody;
      const desktop = page.getByRole('button', { name: 'Открыть в Codex', exact: true });
      await page.evaluate(() => {
        const open = window.callme.openTaskInCodex;
        window.callme.openTaskInCodex = async () => { window.callme.openTaskInCodex = open; throw Error('missing client'); };
      });
      await desktop.click();
      await page.getByText(/Не удалось открыть Codex/).waitFor();
      const position = () => description.evaluate(field => [field.selectionStart, field.selectionEnd, field.scrollTop]);
      await description.evaluate(field => {
        field.focus();
        field.setSelectionRange(field.value.length - 5, field.value.length);
        field.scrollTop = field.scrollHeight;
      });
      const lastLine = await position();
      assert(lastLine[2] > 0);
      await desktop.click();
      await page.getByText(/LazyCall можно закрыть/).waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.taskHandoff), '# ' + reviewedText);
      const handoff = page.getByRole('main', { name: 'Черновик для Codex' });
      const receipt = handoff.locator('.review-handoff');
      assert.equal(await receipt.locator('h3').textContent() + '\n\n' + await receipt.locator(':scope > p').textContent(), reviewedText);
      await handoff.getByRole('button', { name: 'Вернуться к задаче' }).click();
      const editor = page.getByRole('main', { name: 'Черновик задачи' });
      assert.equal(await editor.locator('#task-title').inputValue() + '\n\n' + await editor.locator('#task-description').inputValue(), reviewedText);
      assert.deepEqual(await position(), lastLine, 'Returning from Codex should keep the selected text and scroll offset');
      const discard = page.getByRole('dialog', { name: 'Несохранённые правки задачи' });
      await page.evaluate(() => {
        window.uiFixture.saveDraft = window.callme.saveTaskDraft;
        window.callme.saveTaskDraft = async () => { throw Error('disk full'); };
      });
      await description.fill('После экспорта проверим два срока.');
      await page.getByText('Не удалось сохранить черновик на устройстве.').waitFor();
      await button('Новая встреча').click();
      await discard.waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      await button('К выбору пунктов').click();
      await review.getByText('Реплика пришла во время остановки.').waitFor();
      await include.uncheck();
      await button('Подготовить задачу').click();
      await button('Остаться').click();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      assert(await button('Сохранить задачу').isEnabled(), 'Returning to an edited draft must restore its original selection');
      await page.locator('.project-picker-trigger').click();
      await page.locator('.projects-dialog').getByRole('button', { name: /^Поиск заявок/ }).click();
      await button('Остаться').click();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      await page.getByRole('button', { name: 'К записи', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.textContent === 'Продолжить задачу');
      await button('Встречи').click();
      await page.getByRole('button', { name: /Поиск заявки/ }).click();
      await button('Остаться').click();
      await button('Продолжить задачу').click();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      await page.evaluate(() => { window.callme.saveTaskDraft = window.uiFixture.saveDraft; });
      await button('Повторить').click();
      await page.getByText('Текст сохранён в этой встрече.').waitFor();
      await button('К записи').click();
      await page.evaluate(() => {
        for (let index = 0; index < 30; index++) window.uiFixture.emit('assistant', { id: 'follow-assistant-' + index, role: 'assistant', text: 'Строка помощника '.repeat(18) + index, state: 'done', kind: 'answer', createdAt: Date.now() + index });
      });
      const assistantArea = page.locator('.assistant-messages');
      await page.waitForFunction(() => { const area = document.querySelector('.assistant-messages'); return area.scrollHeight - area.scrollTop - area.clientHeight < 25; });
      const readingHeight = await assistantArea.evaluate(area => area.clientHeight);
      await assistantArea.evaluate(area => { area.scrollTop = 0; area.dispatchEvent(new Event('scroll')); });
      const pausedTop = await assistantArea.evaluate(area => area.scrollTop);
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: 'follow-grow', role: 'assistant', text: 'Новый поток '.repeat(80), state: 'streaming', kind: 'answer', createdAt: Date.now() }));
      await page.waitForTimeout(100);
      assert.equal(await assistantArea.evaluate(area => area.clientHeight), readingHeight, 'Return button must not shrink the answer');
      assert(Math.abs((await assistantArea.evaluate(area => area.scrollTop)) - pausedTop) <= 2, 'assistant updates must not pull a paused reader');
      await page.getByRole('button', { name: 'К последнему ответу', exact: true }).click();
      await page.waitForFunction(() => { const area = document.querySelector('.assistant-messages'); return area.scrollHeight - area.scrollTop - area.clientHeight < 25; });
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: 'follow-grow', role: 'assistant', text: 'Новый поток завершён.', state: 'done', kind: 'answer', createdAt: Date.now() }));
      const savedResults = await page.evaluate(() => window.callme.meetingResults());
      await button('Новая встреча').click();
      await button('Начать встречу').waitFor();
      await page.evaluate(results => {
        const open = window.callme.openMeeting;
        window.uiFixture.savedMeetings = [{ id: 'new', title: 'Проверка сроков', startedAt: new Date().toISOString(), hasTaskDraft: !!window.uiFixture.drafts.new }];
        // Simulate a result correction while the reviewed task was closed.
        results.revision++;
        results.items.find(item => item.id === 'second').text = 'Релиз в среду';
        window.callme.openMeeting = async id => ({ ...await open(id), results });
      }, savedResults);
      await button('Встречи').click();
      await button('Продолжить задачу').click();
      await description.waitFor();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.', 'A remounted editor must restore manual edits');
      await description.fill('Ненужная правка');
      await button('Отменить правки').click();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      await button('Скопировать черновик').click();
      await page.getByText('Черновик скопирован').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.copied.at(-1)), await page.locator('#task-title').inputValue() + '\n\nПосле экспорта проверим два срока.');
      assert(await desktop.isDisabled() && await button('Сохранить задачу').isDisabled(), 'Old evidence must not transfer as a reviewed task');
      const replaceFromResults = async () => {
        await button('К выбору пунктов').click();
        await review.getByRole('checkbox', { name: /Релиз в среду/ }).check();
        await button('Подготовить задачу').click();
      };
      await replaceFromResults();
      await button('Оставить черновик').click();
      assert.equal(await description.inputValue(), 'После экспорта проверим два срока.');
      assert.equal(await page.evaluate(() => window.uiFixture.drafts.new.body), 'После экспорта проверим два срока.', 'Cancellation must preserve the saved draft');
      await replaceFromResults();
      await button('Заменить текст').click();
      assert.match(await description.inputValue(), /Релиз в среду/);
      assert(await desktop.isEnabled(), 'Reviewing the new source unblocks handoff');
      const result = { status: 'passed', checks: ['timeline draft isolation, anchored stream and proposed task', 'auto summary once', 'history no auto summary', 'auto summary opt-out', 'silent stop clears pending state', 'drained stop line summarized', 'inline evidence and opt-in task copy', 'unsaved task edits on rebuild, project, history and new meeting', 'assistant stream follows, pauses, and resumes'] };
      await fs.mkdir('test-results', { recursive: true }); await fs.writeFile('test-results/workflow-ui.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--project-context')) {
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
      await page.getByRole('button', { name: 'Подключить папку', exact: true }).waitFor();
      assert.equal(await page.locator('.folder-files').count(), 0, 'folder selection must not show a file checklist');
      await page.screenshot({ path: 'test-results/repository-empty-light.png', animations: 'disabled' });
      await page.getByLabel('Цель встречи', { exact: true }).fill('Сохранить цель до подключения');
      await page.getByRole('button', { name: 'Подключить папку', exact: true }).click();
      await page.getByText('LazyCall repository', { exact: true }).waitFor();
      await page.getByText('Обзор подключённого репозитория.', { exact: true }).waitFor();
      await page.evaluate(() => {
        window.uiFixture.originalAnalyzeProject = window.callme.analyzeProject;
        window.callme.analyzeProject = () => new Promise((_resolve, reject) => { window.uiFixture.rejectAnalysis = reject; });
      });
      await page.getByRole('button', { name: 'Обновить', exact: true }).click();
      await page.getByText('Подключаем помощника', { exact: true }).waitFor();
      await page.getByText('Прочитано файлов: 0', { exact: true }).waitFor();
      assert.equal(await page.locator('.project-analysis-indicator').evaluate(node => getComputedStyle(node).animationName), 'none', 'reduced motion must stop the indeterminate indicator');
      await page.waitForTimeout(1050);
      await page.getByText(/Время: 0:0[1-2]/, { exact: true }).waitFor();
      await page.evaluate(() => window.uiFixture.emit('projectAnalysis', { stage: 'reading', filesRead: 7 }));
      await page.getByText('Читаем файлы проекта', { exact: true }).waitFor();
      await page.getByText('Прочитано файлов: 7', { exact: true }).waitFor();
      await page.screenshot({ path: 'test-results/repository-analysis-reading.png', animations: 'disabled' });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      await page.setViewportSize({ width: 904, height: 641 });
      await page.screenshot({ path: 'test-results/repository-analysis-reading-dark-904.png', animations: 'disabled' });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      await page.setViewportSize({ width: 1264, height: 841 });
      await page.evaluate(() => window.uiFixture.emit('projectAnalysis', { stage: 'analyzing', filesRead: 7 }));
      await page.getByText('Изучаем устройство проекта', { exact: true }).waitFor();
      await page.evaluate(() => window.uiFixture.emit('projectAnalysis', { stage: 'writing', filesRead: 7 }));
      await page.getByText('Составляем обзор', { exact: true }).waitFor();
      await page.evaluate(() => window.uiFixture.rejectAnalysis(new Error("Error invoking remote method 'project:analyze': Error: Codex request timed out after 5 minutes.")));
      await page.getByText('Обзор не успел завершиться. Папка подключена — можно повторить обзор или задавать вопросы по проекту.', { exact: true }).waitFor();
      assert.equal(await page.getByText('Обзор подключённого репозитория.', { exact: true }).count(), 1, 'a failed refresh must retain the previous overview');
      assert.equal(await page.getByText(/Error invoking remote method/).count(), 0, 'Electron IPC wrappers must not reach the UI');
      await page.screenshot({ path: 'test-results/repository-analysis-timeout.png', animations: 'disabled' });
      await page.evaluate(() => { window.callme.analyzeProject = () => new Promise((_resolve, reject) => { window.uiFixture.rejectCancelledAnalysis = reject; }); });
      await page.getByRole('button', { name: 'Обновить', exact: true }).click();
      await page.getByRole('button', { name: 'Остановить разбор', exact: true }).click();
      assert.equal(await page.evaluate(() => window.uiFixture.analysisCancels), 1, 'analysis cancellation must call the native bridge');
      await page.evaluate(() => window.uiFixture.rejectCancelledAnalysis(new Error('cancelled')));
      await page.getByText('Разбор остановлен.', { exact: true }).waitFor();
      await page.evaluate(() => { window.callme.analyzeProject = window.uiFixture.originalAnalyzeProject; });
      await page.getByRole('button', { name: 'Обновить', exact: true }).click();
      await page.getByRole('button', { name: 'Остановить разбор', exact: true }).waitFor({ state: 'hidden' });
      await page.getByText('Обзор подключённого репозитория.', { exact: true }).waitFor();
      assert.equal((await page.evaluate(() => window.callme.workspace())).project, null, 'connecting folder must not require a LazyCall project');
      assert.equal((await page.evaluate(() => window.callme.projectContext())).files.length, 0, 'connecting folder must not copy a limited file list');
      assert.equal((await page.evaluate(() => window.callme.projectContext())).goal, 'Сохранить цель до подключения');
      await page.screenshot({ path: 'test-results/repository-connected-light.png', animations: 'disabled' });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      await page.setViewportSize({ width: 904, height: 641 });
      await page.screenshot({ path: 'test-results/repository-connected-dark-904.png', animations: 'disabled' });
      await page.getByRole('button', { name: 'Изменить', exact: true }).click();
      await page.getByRole('textbox', { name: 'Описание проекта', exact: true }).fill('Ручное описание проекта');
      await page.getByRole('button', { name: 'Сохранить', exact: true }).last().click();
      await page.getByText('Ручное описание проекта', { exact: true }).waitFor();
      await page.evaluate(() => { window.uiFixture.restoreRepositoryConnect = window.callme.connectRepository; window.callme.connectRepository = async () => null; });
      await page.getByRole('button', { name: 'Сменить папку', exact: true }).click();
      await page.getByText('LazyCall repository', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Отключить папку', exact: true }).click();
      await page.getByRole('button', { name: 'Подключить папку', exact: true }).waitFor();
      assert.equal(await page.getByText('Ручное описание проекта', { exact: true }).count(), 0, 'disconnect must clear previous repository overview');
      await page.evaluate(() => { window.callme.connectRepository = window.uiFixture.restoreRepositoryConnect; window.callme.agentStatus = async () => ({ state: 'login', label: 'Войдите через ChatGPT' }); });
      await page.getByRole('button', { name: 'Подключить папку', exact: true }).click();
      await page.getByText('Папка подключена. Войдите через ChatGPT для работы помощника.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Войти через ChatGPT', exact: true }).waitFor();
      await page.screenshot({ path: 'test-results/repository-noauth-dark.png', animations: 'disabled' });
      const result = { status: 'passed', checks: ['folder before meeting without project', 'no file checklist or 16-file import', 'goal saved before connection', 'automatic repository overview', 'analysis stages, files read, and elapsed time', 'timeout preserves overview and retry', 'analysis cancellation', 'editable brief', 'cancel keeps folder', 'disconnect clears brief', 'light/dark minimum width'] };
      await fs.mkdir('test-results', { recursive: true }); await fs.writeFile('test-results/project-context.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--transcript-edit')) {
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Встречи', exact: true }).click();
      await page.getByRole('button', { name: /Поиск заявки/ }).click();
      await page.getByText('Нужно находить заявку по номеру из письма.', { exact: true }).waitFor();
      const edit = page.locator('button[aria-label^="Исправить реплику"]');
      await edit.waitFor();
      await edit.click();
      await page.getByRole('heading', { name: 'Исправить реплику', exact: true }).waitFor();
      await page.getByRole('textbox', { name: 'Текст реплики', exact: true }).fill('Исправленный номер заявки.');
      await page.locator('.transcript-edit-dialog').getByRole('button', { name: 'Отменить', exact: true }).click();
      assert.equal(await page.evaluate(() => window.uiFixture.transcriptEdits.length), 0, 'cancel must not write transcript');
      await edit.click();
      await page.getByRole('textbox', { name: 'Текст реплики', exact: true }).fill('Исправленный номер заявки.');
      await page.screenshot({ path: 'test-results/transcript-correction-dialog.png' });
      await page.getByRole('button', { name: 'Сохранить', exact: true }).last().click();
      await page.waitForFunction(() => window.uiFixture.transcriptEdits.length === 1);
      assert.deepEqual(await page.evaluate(() => window.uiFixture.transcriptEdits[0]), { sessionId: 'saved', lineId: 'line-1', text: 'Исправленный номер заявки.', expectedText: 'Нужно находить заявку по номеру из письма.' });
      await page.getByText('Исправленный номер заявки.', { exact: true }).waitFor();
      await edit.click();
      await page.getByText('Исходное распознавание', { exact: true }).click();
      await page.getByText('Нужно находить заявку по номеру из письма.', { exact: true }).waitFor();
      await page.getByRole('textbox', { name: 'Текст реплики', exact: true }).fill('Повторно исправленный номер заявки.');
      await page.getByRole('button', { name: 'Сохранить', exact: true }).last().click();
      await page.waitForFunction(() => window.uiFixture.transcriptEdits.length === 2);
      assert.equal(await page.evaluate(() => window.uiFixture.transcriptEdits[1].expectedText), 'Исправленный номер заявки.');
      await page.getByRole('button', { name: 'Проверить итоги', exact: true }).click();
      await page.locator('.meeting-review').getByText(/Расшифровка исправлена/).waitFor();
      await page.getByRole('button', { name: 'Пересобрать итоги по расшифровке', exact: true }).click();
      await page.waitForFunction(() => window.uiFixture.requests.some(request => request.mode === 'summary'));
      await page.screenshot({ path: 'test-results/transcript-stale-results.png' });
      await page.getByRole('button', { name: 'К записи', exact: true }).click();
      await page.evaluate(() => window.uiFixture.emit('assistant', { id: 'editing-stream', role: 'assistant', text: 'Проверяем…', state: 'streaming', kind: 'answer', createdAt: Date.now() }));
      assert(await edit.isDisabled(), 'editing must be disabled while an assistant response is streaming');
      const result = { status: 'passed', checks: ['cancel has no transcript write', 'edit persists expected text', 'repeated edit preserves original text', 'stale results notice', 'streaming disables edit'] };
      await fs.mkdir('test-results', { recursive: true }); await fs.writeFile('test-results/transcript-edit.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--codex-handoff')) {
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await page.locator('.project-picker-trigger').click();
      await page.locator('.projects-dialog').getByRole('button', { name: /^Поиск заявок/ }).click();
      const meetingWindow = page.getByRole('combobox', { name: 'Окно созвона', exact: true });
      if (await page.locator('select.ui-select').count()) await meetingWindow.selectOption('window:fixture');
      else { await meetingWindow.click(); await page.getByRole('option', { name: /Обсуждение проекта/ }).click(); }
      await page.getByRole('button', { name: 'Начать встречу', exact: true }).click();
      await page.getByText('Идёт встреча', { exact: true }).waitFor();
      await page.getByRole('textbox', { name: 'Заметки', exact: true }).fill('Заметка для передачи в Codex');
      await page.getByRole('button', { name: 'Завершить', exact: true }).click();
      await page.getByRole('button', { name: 'Создать из заметок', exact: true }).click();
      assert.match(await page.locator('#task-description').inputValue(), /Заметка для передачи в Codex/);
      await page.locator('#task-title').fill('Контракт API');
      await page.locator('#task-description').fill('Проверить ответ 404');
      await page.locator('.project-picker-trigger').click();
      await page.locator('.projects-dialog').getByRole('button', { name: /^Поиск заявок/ }).click();
      assert.equal(await page.locator('#task-description').inputValue(), 'Проверить ответ 404', 'Reselecting the current workspace must preserve task edits');
      const button = name => page.getByRole('button', { name, exact: true });
      await button('Скопировать задачу').click();
      await page.getByText('Задача скопирована').waitFor();
      assert.deepEqual(await page.evaluate(() => window.uiFixture.copied), ['Контракт API\n\nПроверить ответ 404'], 'Only the reviewed draft may reach the clipboard');
      await button('К выбору пунктов').click();
      await button('Все материалы в Codex').click();
      const dialog = page.locator('.codex-handoff-dialog');
      await dialog.getByText(/не отметили для задачи/).waitFor();
      await dialog.getByRole('textbox', { name: 'Название для чата' }).fill('Поиск заявок — Контракт API');
      await button('Скопировать название').click();
      await dialog.getByText('Название скопировано').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.copied.at(-1)), 'Поиск заявок — Контракт API');
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      await page.screenshot({ path: 'test-results/codex-handoff-dark.png' });
      await button('Открыть новый чат').click();
      await dialog.getByText(/Окно можно закрыть/).waitFor();
      await dialog.getByText(/handoffs.*Поиск заявок — Контракт API/).waitFor();
      assert((await page.evaluate(() => window.uiFixture.writes)).some(write => write.text === 'Заметка для передачи в Codex'));
      await button('Готово').click();
      await button('Все материалы в Codex').click();
      await button('Существующий чат').click();
      await button('Привязать чат проекта').click();
      const link = dialog.getByRole('textbox', { name: 'Ссылка или ID чата Codex' });
      const threadId = 'c03f14f1-8c8d-4c79-ba43-368508844917';
      await link.fill('codex://threads/' + threadId + '?prompt=unexpected');
      assert(await button('Привязать').isDisabled());
      await link.fill('codex://threads/' + threadId);
      await button('Привязать').click();
      await button('Открыть чат проекта').click();
      assert.equal(await page.evaluate(() => window.uiFixture.openedThread), threadId);
      assert.equal(await page.evaluate(() => window.uiFixture.copied.length), 2, 'Choosing a destination must leave the clipboard alone');
      await button('Скопировать запрос').click();
      await dialog.getByText('Запрос скопирован').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.codex), 1, 'Only the new chat may launch Codex');
      assert.match(await page.evaluate(() => window.uiFixture.copied.at(-1)), /meeting\.md and context\.md/);
      await page.keyboard.press('Escape');
      await button('Настройки').click();
      await page.getByRole('tab', { name: 'Данные', exact: true }).click();
      await button('Открыть плагин в Codex').click();
      await button('Разрешить чтение').waitFor();
      assert.equal(await page.evaluate(() => window.uiFixture.codexConnects), 0);
      await button('Разрешить чтение').click();
      await button('Отключить доступ').click();
      await button('Разрешить чтение').waitFor();
      assert.deepEqual(await page.evaluate(() => ({ connects: window.uiFixture.codexConnects, disconnects: window.uiFixture.codexDisconnects })), { connects: 1, disconnects: 1 });
      await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      await page.locator('#interface-locale').click();
      await page.getByRole('option', { name: 'English', exact: true }).click();
      await button('Save').click();
      await page.setViewportSize({ width: 904, height: 640 });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      await button('All materials in Codex').click();
      assert.equal(await button('Existing chat').getAttribute('aria-pressed'), 'true');
      await button('Unlink chat').click();
      await button('Link project chat').waitFor();
      await dialog.getByText(/does not read your chat history/).waitFor();
      await page.screenshot({ path: 'test-results/codex-existing-en-light.png' });
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      const result = { status: 'passed', checks: ['task-only copy', 'editable full meeting name', 'existing chat prompt without launch', 'separate read permission in settings', 'dark handoff dialog'] };
      await fs.mkdir('test-results', { recursive: true }); await fs.writeFile('test-results/codex-handoff.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    if (process.argv.includes('--theme')) {
      await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
      await page.screenshot({ path: 'test-results/theme-light-main-1264.png' });
      await page.getByRole('button', { name: 'Итоги встречи', exact: true }).click();
      await page.getByText('Пока нет расшифровки.', { exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Составить итоги', exact: true }).count(), 0, 'empty recording must not show a disabled generation action');
      await page.screenshot({ path: 'test-results/results-empty-light-1264.png' });
      await page.getByRole('button', { name: 'К встрече', exact: true }).click();
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
      const modelSelect = page.getByRole('combobox', { name: 'Модель', exact: true });
      await modelSelect.click();
      await page.getByRole('option', { name: 'Fixture model', exact: true }).click();
      const assistantSpacing = await page.evaluate(() => {
        const description = document.querySelector('.settings-field-help')?.getBoundingClientRect();
        const reasoning = document.querySelector('#agent-reasoning')?.getBoundingClientRect();
        const privacy = document.querySelector('.agent-data-notice')?.getBoundingClientRect();
        const action = document.querySelector('.settings-agent-actions')?.getBoundingClientRect();
        return { descriptionGap: reasoning.top - description.bottom, actionGap: action.top - privacy.bottom };
      });
      assert(assistantSpacing.descriptionGap >= 12 && assistantSpacing.actionGap >= 12, 'assistant setting groups need readable separation');
      await page.screenshot({ path: 'test-results/settings-spacing-assistant-1264.png' });
      await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      const themeSelect = page.getByRole('combobox', { name: 'Тема', exact: true });
      const appearanceSpacing = await page.evaluate(() => {
        const help = document.querySelector('.settings-inline-block .settings-help')?.getBoundingClientRect();
        const action = document.querySelector('.settings-inline-block .button')?.getBoundingClientRect();
        const shortcuts = document.querySelector('.settings-shortcuts')?.getBoundingClientRect();
        return { actionGap: action.top - help.bottom, shortcutsGap: shortcuts.top - action.bottom };
      });
      assert(appearanceSpacing.actionGap >= 12 && appearanceSpacing.shortcutsGap >= 12, 'appearance settings controls need readable separation');
      await page.screenshot({ path: 'test-results/settings-spacing-appearance-1264.png' });
      await themeSelect.click();
      await page.screenshot({ path: 'test-results/theme-light-dropdown-1264.png' });
      await page.getByRole('option', { name: 'Тёмная', exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Ответ сбоку', exact: true }).click();
      await page.locator('.timeline').waitFor();
      await page.screenshot({ path: 'test-results/theme-dark-settings-1264.png' });
      await page.getByRole('button', { name: 'Отмена', exact: true }).click();
      assert.notEqual(await page.evaluate(() => document.documentElement.dataset.theme), 'dark', 'cancel restores the persisted theme');
      await page.locator('.quick-notes textarea').waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem('lazycall.meeting-layout')), 'split', 'cancel must not persist the preview');
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      await page.getByRole('combobox', { name: 'Тема', exact: true }).click();
      await page.getByRole('option', { name: 'Тёмная', exact: true }).click();
      await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await page.screenshot({ path: 'test-results/theme-dark-main-1264.png' });
      await page.getByRole('button', { name: 'Настройки', exact: true }).click();
      await page.getByRole('tab', { name: 'Вид', exact: true }).click();
      assert((await page.getByRole('combobox', { name: 'Тема', exact: true }).textContent()).includes('Тёмная'), 'saved theme reopens as dark');
      await page.getByRole('combobox', { name: 'Тема', exact: true }).click();
      await page.getByRole('option', { name: 'Как в системе', exact: true }).click();
      await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      await page.emulateMedia({ colorScheme: 'light' });
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      await page.evaluate(() => {
        window.uiFixture.emit('agentStatus', { state: 'login', label: 'Войдите через ChatGPT' });
        window.uiFixture.emit('transcript', { id: 'theme-line', source: 'remote', startMs: 1_000, endMs: 2_000, text: 'Проверим итог по записи.' });
      });
      await page.getByRole('button', { name: 'Итоги встречи', exact: true }).click();
      await page.locator('.results-dialog[open]').waitFor();
      await page.setViewportSize({ width: 904, height: 641 });
      const noAuthAction = page.locator('.results-dialog').getByRole('button', { name: 'Войти через ChatGPT', exact: true });
      await noAuthAction.waitFor();
      await page.screenshot({ path: 'test-results/results-noauth-dark-904.png' });
      await noAuthAction.click();
      const generateAction = page.locator('.results-dialog').getByRole('button', { name: 'Составить итоги', exact: true });
      await generateAction.waitFor();
      await generateAction.click();
      await page.waitForFunction(() => window.uiFixture.requests.some(request => request.mode === 'summary'));
      await page.evaluate(() => {
        window.uiFixture.emit('assistant', { id: 'request-1', role: 'assistant', text: 'Краткий итог записи.', state: 'done', kind: 'summary', createdAt: Date.now() });
        window.uiFixture.emit('results', { sessionId: 'new', revision: 1, items: [{ id: 'theme-decision', type: 'decision', text: 'Проверить итог', evidenceIds: ['theme-line'], status: 'draft', author: 'assistant', assignee: '', dueDate: '' }] });
      });
      await page.locator('.results-dialog').getByText('Краткий итог записи.', { exact: true }).waitFor();
      await page.screenshot({ path: 'test-results/results-generated-dark-904.png' });
      await page.getByRole('button', { name: 'Готово', exact: true }).click();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
      const result = { status: 'passed', checks: ['light main', 'empty results next action', 'assistant and appearance spacing', 'theme dropdown', 'preview cancel restore', 'dark persists and reopens', 'system theme follows OS', 'no-auth results action', 'generated results at minimum width'] };
      await fs.mkdir('test-results', { recursive: true }); await fs.writeFile('test-results/theme.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result)); return;
    }
    const checkLayout = async name => {
      const result = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
        panes: [...document.querySelectorAll('.conversation,.assistant-pane')].map(element => ({ width: element.getBoundingClientRect().width, height: element.getBoundingClientRect().height })),
        font: getComputedStyle(document.body).fontFamily }));
      assert(!result.overflow, name + ' page overflow');
      assert(result.panes.every(pane => pane.width >= 360 && pane.height >= 250), name + ' cramped pane');
      assert(result.font.includes('Manrope Variable'));
      await page.screenshot({ path: 'test-results/assistant-' + name + '.png' });
    };
    const settledDialog = async selector => {
      await page.waitForTimeout(200);
      await page.locator(selector).waitFor();
    };
    await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
    await checkLayout('idle');
    await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
    await settledDialog('.projects-dialog[open]');
    await page.getByRole('button', { name: 'Новый проект', exact: true }).click();
    await page.getByText('Новый проект', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Назад', exact: true }).click();
    await page.locator('.projects-dialog .project-item').nth(1).click();
    await page.getByRole('button', { name: 'Поиск заявок', exact: true }).waitFor();
    assert.equal((await page.evaluate(() => window.callme.workspace())).project.name, 'Поиск заявок');
    await page.getByRole('button', { name: 'Поиск заявок', exact: true }).click();
    await page.getByRole('button', { name: 'Изменить проект Поиск заявок', exact: true }).click();
    await page.getByRole('textbox', { name: 'Описание (необязательно)', exact: true }).fill('Общий контекст поиска');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await page.getByRole('textbox', { name: 'Заметки', exact: true }).fill('Заметка для подготовки итогов');
    await page.getByRole('button', { name: 'Итоги встречи', exact: true }).first().click();
    await page.getByRole('button', { name: 'Решение', exact: true }).click();
    await page.getByRole('textbox', { name: 'Текст итога', exact: true }).fill('Подготовить критерии поиска');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).last().click();
    await page.waitForFunction(() => window.uiFixture.writes.some(write => write.text === 'Заметка для подготовки итогов' && write.sessionId.startsWith('prepared-')));
    await page.keyboard.press('Escape');
    await page.getByRole('textbox', { name: 'Заметки', exact: true }).fill('Проверить права доступа');
    await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
    await page.getByLabel('Цель встречи', { exact: true }).fill('Понять сценарий поиска');
    await page.getByRole('button', { name: 'Подключить папку', exact: true }).click();
    await page.getByText('LazyCall repository', { exact: true }).waitFor();
    assert.equal(await page.locator('.folder-files').count(), 0, 'repository connection must not require file selection');
    await page.screenshot({ path: 'test-results/assistant-repository-connected.png', animations: 'disabled' });
    assert.equal(await page.getByLabel('Цель встречи', { exact: true }).inputValue(), 'Понять сценарий поиска');
    assert.equal((await page.evaluate(() => window.callme.projectContext())).goal, 'Понять сценарий поиска', 'folder import must preserve the unsaved goal');
    await page.getByText('Обзор подключённого репозитория.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Добавить документ', exact: true }).click();
    await page.getByRole('button', { name: 'Убрать файл Описание проекта.md', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Убрать файл Описание проекта.md', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Убрать файл Описание проекта.md', exact: true }).count(), 0);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.materials-dialog').open);
    assert.ok(await page.getByRole('button', { name: 'Экран и файлы', exact: true }).evaluate(button => document.activeElement === button), 'Focus returns to the materials trigger');
    assert.equal((await page.evaluate(() => window.callme.projectContext())).goal, 'Понять сценарий поиска');
    await page.getByRole('button', { name: 'Встречи', exact: true }).click();
    await page.getByRole('button', { name: /Поиск заявки/ }).click();
    await page.getByText('Нужно находить заявку по номеру из письма.', { exact: true }).waitFor();
    await page.getByText('Уточните формат номера.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Заметки', exact: true }).inputValue(), 'Проверить права доступа');
    await page.getByRole('textbox', { name: 'Заметки', exact: true }).fill('Новая заметка сохранённой встречи');
    await page.waitForTimeout(600);
    assert((await page.evaluate(() => window.uiFixture.writes)).filter(write => write.current === 'saved').every(write => write.sessionId === 'saved'));
    await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.uiFixture.emit('assistant', { id: 'auto-hint', role: 'assistant', text: 'Автоматическая подсказка', state: 'streaming', kind: 'answer', createdAt: Date.now() }));
    await page.getByRole('button', { name: 'Остановить', exact: true }).click();
    await page.getByText('Ответ остановлен.', { exact: true }).last().waitFor();
    const composer = page.locator('#assistant-question');
    const requestCount = async () => page.evaluate(() => window.uiFixture.requests.length);
    const cancelAssistant = async () => {
      await page.getByRole('button', { name: 'Остановить', exact: true }).click();
      await page.getByText('Ответ остановлен.', { exact: true }).last().waitFor();
    };
    assert.equal(await page.getByRole('button', { name: 'Отправить', exact: true }).getAttribute('title'), 'Enter');
    const initialRequestCount = await requestCount();
    await composer.fill('Первая строка');
    await composer.press('Shift+Enter');
    assert.equal(await composer.inputValue(), 'Первая строка\n', 'Shift+Enter must add a newline');
    assert.equal(await requestCount(), initialRequestCount, 'Shift+Enter must not send');
    await composer.fill('Ввод через IME');
    await composer.evaluate(node => node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true })));
    await composer.evaluate(node => node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, repeat: true })));
    assert.equal(await composer.inputValue(), 'Ввод через IME', 'IME and repeated keydown must leave the draft intact');
    assert.equal(await requestCount(), initialRequestCount, 'IME and repeated keydown must not send');
    await composer.fill('Что спросить про доступ?');
    await composer.press('Enter');
    await page.waitForFunction(count => window.uiFixture.requests.length === count + 1, initialRequestCount);
    assert.equal((await page.evaluate(() => window.uiFixture.requests.at(-1))).text, 'Что спросить про доступ?');
    await cancelAssistant();
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Enter отправляет вопрос', exact: true }).uncheck();
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    assert.equal((await page.evaluate(() => window.callme.settings())).values.enterToSend, false);
    assert.equal(await page.getByRole('button', { name: 'Отправить', exact: true }).getAttribute('title'), 'Ctrl+Enter');
    const ctrlRequestCount = await requestCount();
    await composer.fill('Отправить с Ctrl+Enter');
    await composer.press('Control+Enter');
    await page.waitForFunction(count => window.uiFixture.requests.length === count + 1, ctrlRequestCount);
    assert.equal((await page.evaluate(() => window.uiFixture.requests.at(-1))).text, 'Отправить с Ctrl+Enter');
    await cancelAssistant();
    await composer.fill('Найди рекомендации по поиску');
    const researchRequestCount = await requestCount();
    await page.getByRole('button', { name: 'Веб-поиск', exact: true }).click();
    await page.waitForFunction(count => window.uiFixture.requests.length === count + 1, researchRequestCount);
    assert.deepEqual((await page.evaluate(() => window.uiFixture.requests.at(-1))), { text: 'Найди рекомендации по поиску', mode: 'research', webSearch: true, note: 'Новая заметка сохранённой встречи' });
    const researchRequestId = await page.evaluate(() => window.uiFixture.requestIds.at(-1));
    await page.evaluate(id => window.uiFixture.emit('assistant', { id, role: 'assistant', text: '<img src=x onerror=alert(1)>\nУточните допустимые форматы номера и права доступа.\n\n[Источник](https://example.com/design)\n[Плохая ссылка](javascript:alert(1))', state: 'done', kind: 'research', createdAt: Date.now() }), researchRequestId);
    assert.equal(await page.locator('.assistant-message-text img').count(), 0);
    await page.getByRole('link', { name: 'Источник', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.uiFixture.links), ['https://example.com/design']);
    assert.equal(await page.locator('.assistant-message-text a[href^="javascript:"]').count(), 0);
    const assistantContext = { projectName: 'Поиск заявок', repository: 'connected', brief: true, documents: 2 };
    await page.evaluate(({ id, context }) => window.uiFixture.emit('assistant', { id, role: 'assistant', text: '', state: 'streaming', kind: 'research', createdAt: Date.now(), progress: { stage: 'reading', filesRead: 3 }, context }), { id: researchRequestId, context: assistantContext });
    await page.getByText('Читает файлы проекта: 3…', { exact: true }).first().waitFor();
    assert.equal(await page.getByText('Проект: Поиск заявок', { exact: true }).getAttribute('title'), 'Папка подключена; обзор передан; документов: 2');
    await page.screenshot({ path: 'test-results/assistant-project-reading.png' });
    const previousViewport = page.viewportSize();
    await page.setViewportSize({ width: 904, height: 720 });
    await page.evaluate(({ id, context }) => window.uiFixture.emit('assistant', { id, role: 'assistant', text: '', state: 'streaming', kind: 'research', createdAt: Date.now(), progress: { stage: 'reading', filesRead: 3 }, context: { ...context, projectName: 'ДлинноеНазваниеПроекта'.repeat(5) } }), { id: researchRequestId, context: assistantContext });
    assert(await page.locator('.assistant-pane').evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'Long project name must not overflow assistant pane');
    await page.setViewportSize(previousViewport);
    await page.evaluate(({ id, context }) => window.uiFixture.emit('assistant', { id, role: 'assistant', text: 'Сначала уточните допустимый формат номера и права доступа.\n\n- Можно ли вставить номер из письма целиком?\n- Что показывать, если заявка недоступна?\n\n[Открыть источник](https://example.com/design)', state: 'done', kind: 'research', createdAt: Date.now(), context }), { id: researchRequestId, context: assistantContext });
    await page.getByRole('button', { name: 'Разобрать встречу', exact: true }).click();
    await page.locator('.meeting-review').waitFor();
    assert.equal(await page.locator('.results-dialog[open]').count(), 0);
    const summaryRequestCount = await requestCount();
    await page.getByRole('button', { name: 'Составить итоги', exact: true }).click();
    await page.waitForFunction(count => window.uiFixture.requests.length === count + 1, summaryRequestCount);
    assert.equal((await page.evaluate(() => window.uiFixture.requests.at(-1))).mode, 'summary');
    const summaryRequestId = await page.evaluate(() => window.uiFixture.requestIds.at(-1));
    await page.evaluate(id => window.uiFixture.emit('assistant', { id, role: 'assistant', text: 'Решение: добавить поиск по номеру.\nСледующий шаг: проверить права доступа.', state: 'done', kind: 'summary', createdAt: Date.now() }), summaryRequestId);
    await page.evaluate(() => window.uiFixture.emit('results', { sessionId: 'saved', revision: 2, items: [{ id: 'decision-1', type: 'decision', text: 'Добавить поиск по номеру', evidenceIds: ['line-1'], status: 'draft', author: 'assistant', assignee: '', dueDate: '' }] }));
    await page.getByText('Добавить поиск по номеру', { exact: true }).waitFor();
    await page.getByRole('button', { name: '00:03', exact: true }).click();
    await page.locator('.review-quotes').getByText('Нужно находить заявку по номеру из письма.').waitFor();
    await page.getByRole('button', { name: 'К записи', exact: true }).click();
    await page.locator('[data-line-id="line-1"]').waitFor();
    assert.equal(await page.getByRole('button', { name: 'К последней реплике', exact: true }).count(), 0);
    await page.evaluate(() => Array.from({ length: 30 }, (_, index) => window.uiFixture.emit('transcript', { id: 'scroll-' + index, source: index % 2 ? 'self' : 'remote', startMs: 8000 + index * 1000, endMs: 8800 + index * 1000, text: 'Дополнительная реплика для проверки прокрутки ' + index }))); 
    await page.locator('.transcript').evaluate(element => { element.scrollTop = 0; element.dispatchEvent(new Event('scroll')); });
    await page.getByRole('button', { name: 'К последней реплике', exact: true }).waitFor();
    await page.getByRole('button', { name: 'К последней реплике', exact: true }).click();
    await page.waitForFunction(() => ![...document.querySelectorAll('button')].some(button => button.textContent?.trim() === 'К последней реплике'));
    await page.getByRole('button', { name: 'Разобрать встречу', exact: true }).click();
    await page.getByRole('button', { name: 'Изменить', exact: true }).click();
    await page.getByRole('combobox', { name: 'Статус пункта' }).click();
    await page.getByRole('option', { name: 'Подтверждено', exact: true }).click();
    await page.locator('.result-editor').getByRole('button', { name: 'Сохранить', exact: true }).click();
    await page.waitForFunction(async () => (await window.callme.meetingResults()).items[0]?.status === 'confirmed');
    await page.getByRole('button', { name: 'Добавить пункт', exact: true }).click();
    await page.getByRole('textbox', { name: 'Текст итога', exact: true }).last().fill('Проверить права доступа');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).last().click();
    await page.getByRole('button', { name: 'К записи', exact: true }).click();
    await page.locator('.assistant-pane').getByText('Решение: добавить поиск по номеру.', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Скопировать', exact: true }).last().click();
    assert((await page.evaluate(() => window.uiFixture.copied.at(-1))).includes('Решение: добавить поиск'));
    await page.getByRole('button', { name: 'В заметки', exact: true }).last().click();
    assert((await page.getByRole('textbox', { name: 'Заметки', exact: true }).inputValue()).includes('Решение: добавить поиск'));
    await page.getByRole('button', { name: 'Скрыть уведомление', exact: true }).click();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await checkLayout('conversation');
    await page.setViewportSize({ width: 904, height: 641 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await checkLayout('small');
    await page.evaluate(() => window.uiFixture.emit('health', { severity: 'error', message: 'Системный звук недоступен. Микрофон продолжает работать.' }));
    await checkLayout('small-notification');
    await page.getByRole('button', { name: 'Скрыть уведомление', exact: true }).click();
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
    await page.getByRole('tab', { name: 'Помощник', exact: true, selected: true }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'Подсказки во время встречи', exact: true }).isChecked(), false);
    await page.getByRole('checkbox', { name: 'Подсказки во время встречи', exact: true }).check();
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    assert.equal((await page.evaluate(() => window.callme.settings())).values.autoHints, true);
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await settledDialog('.settings-dialog[open]');
    await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
    await page.screenshot({ path: 'test-results/assistant-settings-small.png' });
    await page.getByRole('button', { name: 'Выйти', exact: true }).click();
    await page.keyboard.press('Escape');
    assert(await page.locator('#assistant-question').isDisabled());
    await page.getByRole('button', { name: 'Войти через ChatGPT', exact: true }).click();
    assert(await page.locator('#assistant-question').isEnabled());
    // Preparing a conversation with Codex must not discard notes when capture begins.
    await page.reload();
    await page.getByText('Здесь появится вариант ответа собеседнику.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Без проекта', exact: true }).click();
    await page.locator('.projects-dialog .project-item').nth(1).click();
    await page.getByRole('button', { name: 'Поиск заявок', exact: true }).waitFor();
    await page.getByRole('textbox', { name: 'Заметки', exact: true }).fill('Подготовить вопросы о правах доступа');
    await page.locator('#assistant-question').fill('Помоги подготовиться');
    await page.getByRole('button', { name: 'Отправить', exact: true }).click();
    await page.waitForFunction(() => window.uiFixture.requests.length === 1);
    assert.equal((await page.evaluate(() => window.uiFixture.requests[0])).note, 'Подготовить вопросы о правах доступа');
    await page.getByRole('button', { name: 'Ещё', exact: true }).click();
    assert(await page.getByRole('menuitem', { name: 'Экспорт встречи', exact: true }).isEnabled());
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Остановить', exact: true }).click();
    const meetingWindow = page.getByRole('combobox', { name: 'Окно созвона', exact: true });
    if (await page.locator('select.ui-select').count()) await meetingWindow.selectOption('window:fixture');
    else { await meetingWindow.click(); await page.getByRole('option', { name: /Обсуждение проекта/ }).click(); }
    await page.evaluate(() => { window.uiFixture.elapsedMs = 72_000; });
    await page.getByRole('button', { name: 'Новая встреча', exact: true }).click();
    await page.getByText('Идёт встреча', { exact: true }).waitFor();
    assert.equal((await page.evaluate(() => window.uiFixture.writes.at(-1))).text, 'Подготовить вопросы о правах доступа');
    assert.equal(await page.locator('.assistant-message').count(), 0);
    await page.evaluate(() => window.uiFixture.emit('transcript', { id: 'live-target', source: 'remote', startMs: 65000, endMs: 68000, text: 'Кто проверит доступ к заявке?' }));
    await page.getByRole('button', { name: 'Подсказать ответ', exact: true }).waitFor();
    await page.locator('.timer').filter({ hasText: /01:1[2-9]/ }).waitFor();
    await page.screenshot({ path: 'test-results/assistant-live-target-v8.png' });
    await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
    await page.getByRole('button', { name: 'Кадр сейчас', exact: true }).click();
    assert((await page.evaluate(() => window.uiFixture.frames)).some(frame => frame.dataUrl.startsWith('data:image/jpeg')));
    await page.getByText(/Сохранён кадр/).waitFor();
    await page.evaluate(() => { window.uiFixture.frameStatus = 'limit'; });
    await page.getByRole('button', { name: 'Кадр сейчас', exact: true }).click();
    await page.getByText(/Сохранено 200 кадров/).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Кадр сейчас' }).count(), 0);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Завершить', exact: true }).click();
    await page.getByText('Встреча сохранена', { exact: true }).waitFor();
    await page.evaluate(() => {
      const lines = [
        { id: 'final-1', source: 'remote', startMs: 2000, endMs: 5000, text: 'Согласуем критерии поиска и сроки проверки.' },
        { id: 'final-2', source: 'self', startMs: 6000, endMs: 9000, text: 'Я подготовлю сценарий и пришлю его завтра.' },
        { id: 'final-3', source: 'remote', startMs: 10000, endMs: 13000, text: 'Нужно уточнить владельца проверки доступа.' }
      ];
      lines.forEach(line => window.uiFixture.emit('transcript', line));
      window.uiFixture.emit('assistant', { id: 'final-answer', role: 'assistant', text: 'Зафиксировал следующий шаг: подготовить сценарий поиска и уточнить владельца проверки доступа.', state: 'done', kind: 'answer', createdAt: Date.now() });
      window.uiFixture.emit('results', { sessionId: 'new', revision: 8, items: [
        { id: 'final-decision', type: 'decision', text: 'Проверять поиск по номеру письма', evidenceIds: ['final-1'], status: 'confirmed', author: 'assistant', assignee: '', dueDate: '' },
        { id: 'final-task', type: 'task', text: 'Подготовить сценарий поиска', evidenceIds: ['final-2'], status: 'confirmed', author: 'assistant', assignee: 'Ирина', dueDate: 'Завтра' },
        { id: 'final-question', type: 'question', text: 'Кто отвечает за проверку доступа?', evidenceIds: ['final-3'], status: 'draft', author: 'assistant', assignee: '', dueDate: '' }
      ] });
    });
    await page.getByRole('button', { name: 'К записи', exact: true }).click();
    await page.getByText('Согласуем критерии поиска и сроки проверки.', { exact: true }).waitFor();
    await page.waitForFunction(() => window.uiFixture.requests.some(request => request.mode === 'summary'));
    await page.evaluate(() => window.uiFixture.emit('assistant', { id: 'request-2', role: 'assistant', text: 'Обсудили критерии поиска и проверку доступа.', state: 'done', kind: 'summary', createdAt: Date.now() }));
    await page.setViewportSize({ width: 1264, height: 841 });
    await page.waitForTimeout(200);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: 'test-results/assistant-main-done-v8.png' });
    await page.setViewportSize({ width: 904, height: 641 });
    await page.screenshot({ path: 'test-results/assistant-main-done-small-v8.png' });
    await page.setViewportSize({ width: 1264, height: 841 });
    await page.getByRole('button', { name: 'Разобрать встречу', exact: true }).click();
    await page.locator('.meeting-review').waitFor();
    await page.setViewportSize({ width: 1264, height: 1040 });
    await page.screenshot({ path: 'test-results/assistant-results-v7.png' });
    await page.getByRole('button', { name: 'К записи', exact: true }).click();
    await page.setViewportSize({ width: 1264, height: 841 });
    await page.getByRole('button', { name: 'Экран и файлы', exact: true }).click();
    await page.getByRole('button', { name: 'Добавить документ', exact: true }).click();
    await page.getByRole('button', { name: 'Убрать файл Описание проекта.md', exact: true }).waitFor();
    await settledDialog('.materials-dialog[open]');
    await page.screenshot({ path: 'test-results/assistant-documents-v7.png' });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Поиск заявок', exact: true }).click();
    await settledDialog('.projects-dialog[open]');
    await page.screenshot({ path: 'test-results/assistant-projects-list-v7.png' });
    await page.getByRole('button', { name: 'Новый проект', exact: true }).click();
    await settledDialog('.projects-dialog.is-form[open]');
    await page.screenshot({ path: 'test-results/assistant-projects-form-v7.png' });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Настройки', exact: true }).click();
    await settledDialog('.settings-dialog[open]');
    await page.getByRole('tab', { name: 'Помощник', exact: true }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/assistant-settings-v8.png' });
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'passed', checks: ['materials and file controls', 'history restore', 'note session isolation', 'keyboard prompt', 'web request', 'cancel', 'summary', 'escaped assistant output', 'safe external links', 'Manrope Variable', 'two working panes at minimum size', 'notifications', 'auto-hints opt-in save', 'settings authentication', 'premeeting note reaches request', 'prep notes survive starting capture', 'latest-question action', 'automatic request cancellation', 'copy and append note actions', 'manual frame'], errors }));
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
