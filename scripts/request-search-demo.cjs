// Real Playwright HTML reporter, isolated synthetic data, one deliberate regression.
// Keep the failing specimen out of the application's own test discovery and output.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
let html;
function report() {
  if (html) return html;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lazycall-report-'));
  try {
    fs.writeFileSync(path.join(dir, 'orders.spec.cjs'), `
const { test, expect } = require(${JSON.stringify(require.resolve('playwright/test'))});

const orders = [{ id: 4812, project: 'storefront', status: 'pending' }];

function lookup(id, project) {
  const order = orders.find(item => item.id === id);
  return order ? { status: 200, body: order } : { status: 404, body: null };
}

test.describe('Orders API', () => {
  test('Other projects cannot read an order by ID', () => {
    const response = lookup(4812, 'billing');
    try {
      expect(response).toEqual({ status: 404, body: null });
    } catch (error) {
      error.stack = error.stack.split(__dirname).join('tests');
      throw error;
    }
  });

  test('An unknown order returns 404', () => {
    expect(lookup(9999, 'storefront').status).toBe(404);
  });

  test('Members can view orders in their own project', () => {
    expect(lookup(4812, 'storefront').status).toBe(200);
  });
});
`);
    const cli = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');
    const result = spawnSync(process.execPath, [cli, 'test', '--reporter=html', '--workers=1', '--output=run'], {
      cwd: dir, windowsHide: true, encoding: 'utf8', timeout: 30000,
      env: { ...process.env, PLAYWRIGHT_HTML_OPEN: 'never', PLAYWRIGHT_HTML_OUTPUT_DIR: path.join(dir,'report'),
        PLAYWRIGHT_HTML_TITLE: 'Order search' }
    });
    if (result.status !== 1) throw result.error || new Error(result.stderr + result.stdout);
    html = fs.readFileSync(path.join(dir, 'report', 'index.html'), 'utf8');
    return html;
  } finally {
    if (fs.lstatSync(dir).isDirectory()) fs.rmSync(dir, {recursive:true});
  }
}

function demoHtml(locale, autoplay = false) {
  return report() + '<script>(' + function navigate(animate) {
    new MutationObserver(() => {
      if (document.title !== 'LazyCall — pause fixture') document.title = 'LazyCall — pause fixture';
    }).observe(document.head, { subtree: true, childList: true });
    document.title = 'LazyCall — pause fixture';
    const body = document.body;
    body.dataset.step = '0';
    const advance = () => {
      const current = Number(body.dataset.step);
      const link = document.querySelector('a[href*="testId="]');
      if (!current && !link) return;
      if (!current) document.querySelector('a[href*="failed" i]')?.click();
      if (current === 1) link.click();
      if (current === 2) window.scrollTo(0, document.body.scrollHeight);
      if (current === 3) window.scrollTo(0, 132);
      if (current === 4) location.hash = '';
      body.dataset.step = String((current + 1) % 5);
    };
    if (animate) setInterval(advance, 500);
    else window.advanceReport = advance;
  }.toString() + ')(' + autoplay + ')</script>';
}

async function screenShare(browser, locale) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 660 }, colorScheme: 'dark' });
  try {
    await page.route('http://localhost/report', route => route.fulfill({ contentType: 'text/html', body: demoHtml(locale) }));
    await page.goto('http://localhost/report');
    await page.getByText('Other projects cannot read an order by ID', { exact: false }).first().waitFor();
    const images = [];
    for (let i = 0; i < 5; i++) {
      if (i) await page.evaluate(() => window.advanceReport());
      if (i === 2) await page.getByText(/Received/).first().waitFor({ timeout: 4000 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      images.push((await page.screenshot({ type: 'jpeg', quality: 94 })).toString('base64'));
    }
    // Encode the same sequence locally, without reading any screen or microphone.
    const clip = await page.evaluate(async images => {
      const frames = await Promise.all(images.map(async data => {
        const image = new Image();
        image.src = 'data:image/jpeg;base64,' + data;
        await image.decode();
        return image;
      }));
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 660;
      const stream = canvas.captureStream(10);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 6_000_000 });
      const encoded = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(event.data);
        };
        recorder.onerror = reject;
      });
      recorder.start();
      for (const frame of frames) {
        canvas.getContext('2d').drawImage(frame, 0, 0);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      recorder.stop();
      stream.getTracks().forEach(track => track.stop());
      return encoded;
    }, images);
    return { screens: images, clip };
  } finally {
    await page.close();
  }
}

module.exports = { demoHtml, screenShare };
