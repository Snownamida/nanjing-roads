// Layout aid: how many streets in a patch of the city cannot carry their names at a given scale.
// usage: node scripts/probe.mjs a3 "w,s,e,n,scale" ...   (run `npx vite build` first)
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preview } from 'vite';

const [paper, ...probes] = process.argv.slice(2);
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = await preview({ preview: { port: 4184, strictPort: true, host: '127.0.0.1' } });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9334', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'nj-probe-'))}`, 'about:blank'], { stdio: 'ignore' });
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch('http://127.0.0.1:9334/json/list')).json()).find(t => t.type === 'page'); } catch { /* starting */ } }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0; const waiting = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  const send = (method, params = {}) => new Promise(res => { const id = ++seq; waiting.set(id, m => res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
  for (const p of probes) {
    await send('Page.navigate', { url: `http://127.0.0.1:4184/print.html?paper=${paper}&theme=light&probe=${p}` });
    let ready = '';
    for (let i = 0; i < 100 && ready !== '1'; i++) { await sleep(150); ready = (await send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.ready || ""', returnByValue: true })).result.value; }
    const r = JSON.parse((await send('Runtime.evaluate', { expression: 'JSON.stringify(window.labelReport)', returnByValue: true })).result.value);
    console.log(`${p}\t${r.placed}/${r.total}\t${r.missing.join('、')}`);
    if (process.env.PROBE_PNG) {
      const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      writeFileSync(`${process.env.PROBE_PNG}-${probes.indexOf(p)}.png`, Buffer.from(data, 'base64'));
    }
  }
  ws.close();
} finally { chrome.kill(); await new Promise(r => server.httpServer.close(r)); }
