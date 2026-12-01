// Export the print sheets to PDF: A4 / A3 × light / dark.
// usage: npm run pdf   (builds first, then serves dist/ and drives headless Chrome over the DevTools protocol)
// env: CHROME_PATH to override the browser binary, PDF_OUT for the output folder (default prints/)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = process.env.PDF_OUT ?? 'prints';
const SHEETS = [
  { paper: 'a4', theme: 'light', file: '南京路名图谱-A4-浅色.pdf' },
  { paper: 'a4', theme: 'dark', file: '南京路名图谱-A4-深色.pdf' },
  { paper: 'a3', theme: 'light', file: '南京路名图谱-A3-浅色.pdf' },
  { paper: 'a3', theme: 'dark', file: '南京路名图谱-A3-深色.pdf' },
];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = await preview({ preview: { port: 4183, strictPort: true, host: '127.0.0.1' } });
const base = 'http://127.0.0.1:4183/';
const profile = mkdtempSync(join(tmpdir(), 'nj-pdf-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page'); } catch { /* not up yet */ }
  }
  if (!target) throw new Error('Chrome did not start');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const waiting = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    waiting.set(id, m => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  mkdirSync(OUT, { recursive: true });
  for (const s of SHEETS) {
    await send('Page.navigate', { url: `${base}print.html?paper=${s.paper}&theme=${s.theme}` });
    let ready = '';
    for (let i = 0; i < 100 && ready !== '1'; i++) {
      await sleep(200);
      ready = (await send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.ready || ""', returnByValue: true })).result.value;
      if (ready === 'error') throw new Error(`${s.file}: page failed to load data`);
    }
    if (ready !== '1') throw new Error(`${s.file}: timed out`);
    const rep = (await send('Runtime.evaluate', { expression: 'JSON.stringify(window.labelReport || null)', returnByValue: true })).result.value;
    if (rep && rep !== 'null') { const r = JSON.parse(rep); console.log(`  ${s.file}: 直接标名 ${r.placed}/${r.total}（其中引线 ${r.leaders ?? 0}）` + (r.missing.length ? `，标序号 ${r.missing.length}：${r.missing.join('、')}` : '，无序号') + (r.pointMisses?.length ? `；未标地点名：${r.pointMisses.join('、')}` : '')); }
    const { data } = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
    writeFileSync(join(OUT, s.file), Buffer.from(data, 'base64'));
    console.log('wrote', join(OUT, s.file));
  }
  ws.close();
} finally {
  chrome.kill();
  await new Promise(r => server.httpServer.close(r));
}
