// Loads the real panel and overlay pages in headless Chromium and fails if a script throws, a settings page comes up
// empty, or the Roamie draws nothing. Run: node smoke.cjs   (needs `playwright` and its Chromium; see package.json)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(process.env.SHOWCASE || path.join(__dirname, '../../showcase'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const problems = [];
const watch = (page, where) => {
  page.on('pageerror', (e) => problems.push(`${where}: script error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) problems.push(`${where}: console error: ${m.text()}`); });
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    // ---- the settings panel, in the page's own preview mode (no Tauri: it fills itself with a sample state)
    const panel = await browser.newPage({ viewport: { width: 900, height: 700 } });
    watch(panel, 'panel');
    await panel.goto(`${base}/panel/index.html`);
    await panel.waitForSelector('#pane-home > *', { timeout: 8000 }).catch(() => problems.push('panel: the Home page never filled in'));
    const pages = await panel.$$eval('button.navi', (bs) => bs.map((b) => b.dataset.page));
    if (pages.length < 8) problems.push(`panel: only ${pages.length} pages in the sidebar`);
    for (const id of pages) {
      const nav = await panel.$(`#nav-${id}`);
      if (!nav || !(await nav.isVisible())) continue; // a page that is only shown when needed (Needs)
      await nav.click();
      await panel.waitForTimeout(250);
      const n = await panel.$eval(`#pane-${id}`, (p) => (p.hidden ? -1 : p.querySelectorAll('*').length)).catch(() => -2);
      if (n === -2) problems.push(`panel: no pane for "${id}"`);
      else if (n === -1) problems.push(`panel: "${id}" did not open`);
      else if (n < 3) problems.push(`panel: "${id}" is empty`);
    }

    // ---- the overlay page, as Linux runs it, with the app side faked
    const stage = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    watch(stage, 'overlay');
    await stage.addInitScript(() => {
      window.ROAMIE_LINUX = true;
      window.ROAMIE_FULLPAINT = true; // what the layer-shell overlay sets: the redraw-after-change path
      window.__TAURI__ = { core: { invoke: async () => null }, event: { listen: async () => () => {} }, window: {}, webviewWindow: {} };
    });
    await stage.goto(`${base}/desktop.html`);
    await stage.waitForTimeout(3500);
    const drawn = await stage.evaluate(() => {
      let best = 0;
      for (const c of document.querySelectorAll('canvas')) {
        try {
          const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
          if (!d) continue;
          let n = 0;
          for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 0) n++;
          best = Math.max(best, n);
        } catch { /* a canvas we cannot read */ }
      }
      return best;
    });
    if (drawn < 50) problems.push(`overlay: nothing was drawn (${drawn} painted samples), the Roamie is missing`);
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length) { console.error('SMOKE TEST FAILED\n- ' + [...new Set(problems)].join('\n- ')); process.exit(1); }
  console.log('smoke test: ok');
})().catch((e) => { console.error('smoke test crashed:', e); process.exit(2); });
