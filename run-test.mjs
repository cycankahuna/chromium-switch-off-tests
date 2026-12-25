// Runs one test: the normal browser against the same browser with one thing changed.
// The two take turns on the same machine and the order flips every time, so both see the same conditions.
// Usage: node run-test.mjs <test-id>     The tests are in tests.json. There are two kinds:
//   apps: times small web apps (Speedometer 3.1)
//   tabs: times what a person waits for: opening the browser with many tabs, memory, going back to a sleeping tab
// Needs HELIUM (path to the browser) and the Speedometer source folder (SPEEDOMETER, default ./Speedometer).
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mean, median, sure, percent, meaning } from './sums.mjs';

const list = JSON.parse(fs.readFileSync(new URL('./tests.json', import.meta.url), 'utf8')), test = list.tests.find(t => t.id === process.argv[2]);
if (!test) throw new Error('no such test: ' + process.argv[2]);
const { HELIUM, GOOGLE_BUILD, SPEEDOMETER = 'Speedometer', OUT = 'result.json' } = process.env;
const PAIRS = +(process.env.PAIRS ?? 20), ROUNDS = +(process.env.ROUNDS ?? 2), TABS = +(process.env.TABS ?? 20), LIMIT_MS = +(process.env.MINUTES ?? 14) * 60000;
const SUITES = process.env.SUITES ?? list.apps.filter(a => !test.leaveOut?.includes(a)).join(',');   // an app that can't run with this change is left out on both sides
const EXE = { helium: HELIUM, google: GOOGLE_BUILD }, problems = new Set();
const sleep = ms => new Promise(r => setTimeout(r, ms)), total = list => list.reduce((a, p) => a + p.cpuTime, 0);
const throwaway = () => fs.mkdtempSync(path.join(os.tmpdir(), 'switch-off-'));
const remove = dir => { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.log('could not remove ' + dir); } };
let stage = 'starting'; const now = s => { stage = s; if (process.env.STEPS) console.log(new Date().toISOString().slice(14, 22), s); };   // where a run got stuck, if it does
const isBlocker = t => t.url.startsWith('chrome-extension://') && /background_page|service_worker/.test(t.type) && (/ublock/i.test(t.title) || t.url.includes('blockjmkbacgjkknlgpkjjiijinjdanf'));
const kindOf = p => ({ browser: 'main', renderer: 'pages', GPU: 'graphics' })[p.type] ?? 'helpers';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.map': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.txt': 'text/plain' };
async function serve(folder) {
  const base = path.resolve(folder);
  const answer = (q, r) => {
    let f = path.join(base, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(base)) return r.writeHead(403).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'max-age=3600' }).end(d));
  };
  const four = createServer(answer); await new Promise(ok => four.listen(0, '127.0.0.1', ok));
  await new Promise(ok => createServer(answer).once('error', ok).listen(four.address().port, '::1', ok));   // the newer address type too, or every page waits for it
  return four.address().port;
}

async function open(cfg, url, profile) {
  const args = [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-component-update',
    '--disable-background-networking', '--disable-sync', '--window-size=1280,900', ...(cfg.v8 ? ['--js-flags=' + cfg.v8] : []), ...(cfg.switches ?? []), url];
  now('starting the browser'); const t0 = Date.now(), child = spawn(EXE[cfg.browser ?? 'helium'], args, { stdio: 'ignore' });
  let ws, count = 0; const waiting = new Map();
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = ++count, timer = setTimeout(() => { waiting.delete(id); no(new Error(method + ': no answer in 60 s')); }, 60000);
    waiting.set(id, { ok, no, method, timer }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const close = async () => {
    try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {}
    for (let i = 0; i < 50 && child.exitCode === null; i++) await sleep(100);
    if (child.exitCode === null) try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  };
  try {
    const f = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; !fs.existsSync(f) || !fs.readFileSync(f, 'utf8').includes('/devtools'); i++) { if (i > 1200) throw new Error('the browser did not start in 60 s'); await sleep(50); }
    const [p, address] = fs.readFileSync(f, 'utf8').trim().split('\n');
    ws = new WebSocket(`ws://127.0.0.1:${p.trim()}${address.trim()}`);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('could not connect to the browser')); });
    ws.onmessage = e => { const m = JSON.parse(e.data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); clearTimeout(w.timer); m.error ? w.no(new Error(w.method + ': ' + m.error.message)) : w.ok(m.result); };
  } catch (e) { await close(); throw e; }
  return { t0, send, close,
    info: async () => (await send('SystemInfo.getProcessInfo')).processInfo,
    targets: async () => (await send('Target.getTargets')).targetInfos,
    attach: async targetId => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId,
    js: async (code, sessionId) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error('page script: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 200)); return r.result.value; } };
}

// Waits until the browser's own work has died down.
async function quiet(b, least = 2) {
  let last = total(await b.info());
  for (let i = 1, calm = 0; i <= 60 && (calm < 2 || i <= least); i++) { await sleep(1000); const now = total(await b.info()); calm = now - last < 0.15 ? calm + 1 : 0; last = now; }
}

function memoryMB(processes) {   // all together, and split by kind of process
  const out = execFileSync('pwsh', ['-NoProfile', '-Command', `Get-Process -Id ${processes.map(p => p.id).join(',')} -EA SilentlyContinue | ForEach-Object { "$($_.Id) $($_.PrivateMemorySize64)" }; exit 0`], { encoding: 'utf8' });
  const kinds = new Map(processes.map(p => [p.id, kindOf(p)])), by = { all: 0 };
  for (const [id, bytes] of out.trim().split(/\r?\n/).map(l => l.split(' ').map(Number))) { by.all += bytes / 1048576; by[kinds.get(id)] = (by[kinds.get(id)] ?? 0) + bytes / 1048576; }
  return by;
}

// One finished first start per browser. Every run begins from a copy of it, like a browser that has been used before.
const ready = {}, prepare = cfg => ready[(cfg.browser ?? 'helium') + (cfg.adBlocker === false ? '-without-ad-blocker' : '') + JSON.stringify(cfg.blockerSettings ?? '')] ??= firstStart(cfg);
async function firstStart(cfg) {
  const profile = throwaway(), b = await open({ browser: cfg.browser }, 'about:blank', profile);
  try {
    now('letting a first start finish'); await quiet(b, 12);
    const blocker = (await b.targets()).find(isBlocker);
    if (blocker && cfg.adBlocker !== false) {
      const x = await b.attach(blocker.targetId);
      if (cfg.blockerSettings) console.log('ad blocker settings:', await b.js(`import('/js/background.js').then(m => { const u = m.default, want = ${JSON.stringify(cfg.blockerSettings)};
        for (const k in want) { if (typeof u.userSettings[k] !== typeof want[k]) throw new Error('no such setting: ' + k); u.changeUserSettings(k, want[k]); }
        return JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, u.userSettings[k]]))); })`, x));
      // About a minute after a first start it saves its prepared lists by itself. Wait for that, or every run would prepare them again. Asking for it earlier does not last.
      now('letting the ad blocker save its lists'); const until = Date.now() + 150000; let saved = false;
      while (!saved && Date.now() < until) { await sleep(1000); saved = await b.js(`document.readyState === 'complete' && typeof vAPI === 'object' ? import('/js/background.js').then(m => !!m.default.supportStats.allReadyAfter && m.default.selfieIsInvalid === false) : false`, x).catch(() => false); }
      if (!saved) problems.add('the ad blocker did not save its lists in time'); await sleep(3000);
    }
    if (cfg.adBlocker === false) {
      if (!blocker) throw new Error('found no ad blocker to switch off');
      const s = await b.attach((await b.send('Target.createTarget', { url: 'chrome://extensions/' })).targetId); await sleep(2000);
      const said = await b.js(`new Promise(r => chrome.management.setEnabled('${new URL(blocker.url).host}', false, () => r(chrome.runtime.lastError?.message ?? 'off')))`, s);
      console.log('ad blocker:', said); if (said !== 'off') problems.add('could not switch the ad blocker off: ' + said);
      await sleep(2000);
    }
  } finally { await b.close(); }
  return profile;
}

const PROBE = `(() => { const c = globalThis.benchmarkClient, m = c?._hasResults ? c._metrics : null;
  return m ? Object.fromEntries(Object.entries(m).filter(([k, v]) => !/[/]|^(Geomean|Score|Iteration-.*)$/.test(k) && v?.values?.length).map(([k, v]) => [k, v.values])) : null; })()`;
async function apps(b, cfg) {
  now('waiting for the browser to calm down'); await quiet(b);
  const s = await b.attach((await b.targets()).find(t => t.type === 'page').targetId);
  if (cfg.pageScript) { await b.send('Page.enable', {}, s); await b.send('Page.addScriptToEvaluateOnNewDocument', { source: cfg.pageScript }, s); }
  const before = total(await b.info()), start = Date.now(); let found; now('running the web apps');
  await b.send('Page.navigate', { url: `http://127.0.0.1:${port}/?iterationCount=${ROUNDS}&startAutomatically&suites=${SUITES}` }, s);
  while (!found) { await sleep(500); if (Date.now() - start > 400000) throw new Error('the web apps took over 400 s'); found = await b.js(PROBE, s).catch(() => null); }
  const after = await b.info(), each = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, median(v)]));
  return { each, numbers: { timeMs: Math.exp(mean(Object.values(each).map(Math.log))), processorS: total(after) - before, memoryMB: memoryMB(after).all } };
}

function tabUrls() {
  const list = [...fs.readFileSync(path.join(SPEEDOMETER, 'resources', 'tests.mjs'), 'utf8').matchAll(/name:\s*"([^"]+)",\s*url:\s*"([^"]+)"/g)].filter(m => !/Complex-DOM/.test(m[1]));
  list.sort((a, b) => /TodoMVC/.test(a[1]) - /TodoMVC/.test(b[1]));   // the heavier pages first
  return Array.from({ length: TABS }, (_, i) => `http://t${i + 1}.localhost:${port}/resources/${list[i % list.length][2]}`);   // a different website for every tab
}
const TIMES = `(() => { const n = performance.getEntriesByType('navigation')[0], p = performance.getEntriesByName('first-contentful-paint')[0], seen = document.visibilityState === 'visible';
  return document.readyState === 'complete' && n?.loadEventEnd && (p || !seen) ? { seen, began: performance.timeOrigin, loaded: performance.timeOrigin + n.loadEventEnd, drawn: p ? performance.timeOrigin + p.startTime : null } : null; })()`;
async function tabs(b) {
  // The first tab opens with the browser. The rest follow at once, because a hidden browser takes only one address when it starts.
  now('opening the other tabs'); await Promise.all(tabUrls().slice(1).map(url => b.send('Target.createTarget', { url, background: true })));
  const isTab = t => t.type === 'page' && t.url.includes('.localhost:'), until = Date.now() + 90000; let list = [];
  while (list.length < TABS) { list = (await b.targets()).filter(isTab); if (Date.now() > until) throw new Error(`only ${list.length} of ${TABS} tabs opened`); await sleep(50); }
  const read = async (find, since = 0) => {   // times of one tab, once it has loaded
    for (;;) {
      const t = (await b.targets()).filter(isTab).find(find), s = t && await b.attach(t.targetId).catch(() => null), v = s && await b.js(TIMES, s).catch(() => null);
      if (s) await b.send('Target.detachFromTarget', { sessionId: s }).catch(() => {});
      if (v && v.began >= since) return v;
      if (Date.now() > until + 30000) throw new Error('a tab never finished loading'); await sleep(100);
    }
  };
  now('waiting for all tabs to load'); const all = []; for (const t of list) all.push(await read(x => x.targetId === t.targetId));
  const front = all.find(t => t.seen && t.drawn); if (!front) throw new Error('no tab was on screen');
  now('waiting for the browser to calm down'); await quiet(b); const awake = await b.info();
  const numbers = { openMs: front.drawn - b.t0, allTabsMs: Math.max(...all.map(t => t.loaded)) - b.t0, processorS: total(awake) }, inUse = memoryMB(awake); numbers.awakeMB = inUse.all;
  const detail = {}; for (const k of ['main', 'pages', 'graphics', 'helpers']) { detail[k + ' processor s'] = total(awake.filter(p => kindOf(p) === k)); detail[k + ' MB'] = inUse[k] ?? 0; }
  const helper = (await b.targets()).find(isBlocker);   // the built-in ad blocker may put tabs to sleep, a plain page may not
  if (helper) {
    now('putting the tabs to sleep'); const x = await b.attach(helper.targetId), readyAfter = await b.js(`import('/js/background.js').then(m => m.default.supportStats.allReadyAfter)`, x);
    numbers.blockerReadyMs = parseInt(readyAfter); if (!/selfie/.test(readyAfter)) problems.add('the ad blocker had to prepare its lists again: ' + readyAfter);
    const slept = await b.js(`(async () => { const rest = (await new Promise(r => chrome.tabs.query({}, r))).filter(t => !t.active);
      const said = await Promise.all(rest.map(t => new Promise(r => chrome.tabs.discard(t.id, () => r(chrome.runtime.lastError?.message ?? 'ok')))));
      return { of: rest.length, failed: said.find(s => s !== 'ok') ?? null, asleep: (await new Promise(r => chrome.tabs.query({ discarded: true }, r))).length }; })()`, x);
    if (slept.asleep < slept.of) problems.add(`only ${slept.asleep} of ${slept.of} tabs went to sleep: ${slept.failed}`);
    await sleep(2500); numbers.asleepMB = memoryMB(await b.info()).all;
    now('going back to sleeping tabs'); const back = [];
    for (const n of new Set([2, Math.ceil(TABS / 2) + 1, TABS])) {   // go back to three different sleeping tabs, one after the other
      const mine = `//t${n}.localhost:`, at = await b.js(`(async () => { const t = (await new Promise(r => chrome.tabs.query({}, r))).find(t => t.url.includes('${mine}')); const at = Date.now(); chrome.tabs.update(t.id, { active: true }); return at; })()`, x);
      back.push((await read(t => t.url.includes(mine), at - 20)).drawn - at);
    }
    numbers.wakeMs = median(back);
  }
  return { numbers, detail };
}

async function run(side) {
  const cfg = test[side] ?? {}, from = await prepare(cfg), profile = throwaway(); let b;
  try {
    fs.cpSync(from, profile, { recursive: true }); fs.rmSync(path.join(profile, 'DevToolsActivePort'), { force: true });
    b = await open(cfg, test.kind === 'tabs' ? tabUrls()[0] : 'about:blank', profile);
    const out = await (test.kind === 'tabs' ? tabs : apps)(b, cfg);
    const broken = Object.keys(out.numbers).filter(k => !Number.isFinite(out.numbers[k])); if (broken.length) throw new Error('not a number: ' + broken.join(', '));
    out.product = (await b.send('Browser.getVersion')).product; out.adBlocker = (await b.targets()).some(isBlocker);
    if (cfg.adBlocker === false && out.adBlocker) problems.add('the ad blocker was still on');
    if (cfg.adBlocker !== false && !cfg.browser && !out.adBlocker) problems.add('the ad blocker was not running');
    return out;
  } finally { const was = stage; if (b) await b.close(); remove(profile); stage = was; }
}

const port = await serve(SPEEDOMETER), pairs = []; let failures = 0;
const sides = ['normal', 'changed'].map(side => test[side] ?? {});
if (process.env.CI) await Promise.all(sides.map(prepare)); else for (const cfg of sides) await prepare(cfg);   // together in the cloud, one by one on a small laptop
const began = Date.now(), logs = k => pairs.map(p => Math.log(p.changed.numbers[k] / p.normal.numbers[k]));
while (pairs.length < PAIRS) {
  if (pairs.length && (Date.now() - began) * (1 + 1 / pairs.length) > LIMIT_MS) break;   // no time left for another whole pair
  const pair = {};
  try { for (const side of pairs.length % 2 ? ['changed', 'normal'] : ['normal', 'changed']) pair[side] = await run(side); }
  catch (e) { problems.add(`a run failed while ${stage}: ${e.message.slice(0, 200)}`); console.log(`a run failed while ${stage}:`, e.message); if (++failures > 2) break; continue; }
  pairs.push(pair);
  console.log(`pair ${pairs.length}, ${Math.round((Date.now() - began) / 1000)} s:`, Object.entries(pair.changed.numbers).map(([k, v]) => `${k} ${pair.normal.numbers[k]?.toFixed(1)} -> ${v.toFixed(1)}`).join(', '));
  if (test.kind === 'apps' && pairs.length >= 5) { const s = sure(logs('timeMs')); if (Math.abs(s.m) > 0.05 && s.half < Math.abs(s.m) / 4) { console.log('clear enough, stopping early'); break; } }
}
const average = (side, what = 'numbers') => pairs[0]?.[side][what] ? Object.fromEntries(Object.keys(pairs[0][side][what]).map(k => [k, +mean(pairs.map(p => p[side][what][k])).toFixed(2)])) : {};
const both = pairs.length ? Object.keys(pairs[0].normal.numbers).filter(k => pairs.every(p => p.normal.numbers[k] > 0 && p.changed.numbers[k] > 0)) : [];
const result = { id: test.id, what: meaning(test), pairs: pairs.length, rounds: ROUNDS, tabs: TABS, when: new Date().toISOString(), minutes: +((Date.now() - began) / 60000).toFixed(1),
  machine: `${os.cpus()[0]?.model.trim()}, ${os.cpus().length} threads, ${Math.round(os.totalmem() / 2 ** 30)} GB`, browsers: pairs[0] && [pairs[0].normal.product, pairs[0].changed.product],
  problems: [...problems], normal: average('normal'), changed: average('changed'), detail: { normal: average('normal', 'detail'), changed: average('changed', 'detail') }, logs: Object.fromEntries(both.map(k => [k, logs(k).map(x => +x.toFixed(5))])),
  eachApp: pairs[0]?.normal.each && Object.fromEntries(Object.keys(pairs[0].normal.each).map(a => [a, +percent(mean(pairs.map(p => Math.log(p.changed.each[a] / p.normal.each[a])))).toFixed(1)])) };
fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
console.log('RESULT', JSON.stringify({ ...result, logs: undefined, what: undefined }));   // problems are listed in it
for (const p of await Promise.allSettled(Object.values(ready))) if (p.value) remove(p.value);
process.exit(pairs.length ? 0 : 1);
