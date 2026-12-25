// Renders the parts of tracks with Strudel in hidden browser windows, each part to its own WAV (then mix.mjs).
// node tools/audio/music/render.mjs [track …] [--parts lead,pad] [--windows 4]
// Needs Chrome or Edge (or CHROME=<path>). Everything goes to tools/out/music, not in git: Strudel itself, installed there on
// the first run (AGPL: a tool for making the music, never part of the app), the recordings it downloads, the WAVs
// (about 40 MB a part).
import { execSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readScore, textOf } from './score.mjs';
import { chosen } from './tracks.mjs';

export const OUT = fileURLToPath(new URL('../../out/music/', import.meta.url));
/** The bars before the loop's beginning that are rendered too; mix.mjs cuts them off. */
export const BEFORE = 4;
const STRUDEL = `${OUT}node_modules/@strudel/web/dist/`;

function browser() {
  const found = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => p && existsSync(p));
  if (!found) throw new Error('No Chrome found: set CHROME to its path');
  return found;
}

/** Renders jobs ({ name, src, cps, bars, before }) to stems/<name>.wav. Returns what went wrong. */
export async function render(jobs, windows = 4) {
  for (const d of ['cache', 'stems']) mkdirSync(OUT + d, { recursive: true });
  if (!existsSync(STRUDEL)) execSync(`npm install --prefix "${OUT}" --no-audit --no-fund @strudel/web@1.4.0`, { stdio: 'inherit' });
  const errors = [], queue = [...jobs], going = new Map(), began = Date.now();
  let made = 0, open = Math.min(windows, jobs.length), finished;
  const all = new Promise((ok) => { finished = ok; });
  /** A recording: from the cache, or downloaded (some large ones break off: tried again). */
  const recording = (url) => {
    if (!going.has(url)) going.set(url, (async () => {
      const f = `${OUT}cache/${createHash('sha1').update(url).digest('hex')}`;
      if (existsSync(f)) return readFile(f);
      for (let i = 0; ; i++) {
        try {
          const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
          if (!r.ok) throw new Error(`${r.status} for ${url}`);
          const b = Buffer.from(await r.arrayBuffer());
          await writeFile(f, b);
          return b;
        } catch (e) { if (i === 4) { errors.push(String(e)); throw e; } }
      }
    })());
    return going.get(url);
  };
  const body = async (q) => { const c = []; for await (const d of q) c.push(d); return Buffer.concat(c); };
  const server = createServer(async (q, a) => {
    const path = q.url.split('?')[0], give = (type, b) => { a.writeHead(200, { 'content-type': type }); a.end(b); };
    try {
      if (path === '/') return give('text/html', await readFile(new URL('./page.html', import.meta.url)));
      if (path === '/next') { const j = queue.shift(); if (j) return give('application/json', JSON.stringify(j)); a.writeHead(204); return a.end(); }
      if (/^\/strudel\/(assets\/)?[\w.-]+$/.test(path)) return give(/js$/.test(path) ? 'text/javascript' : 'application/octet-stream', await readFile(STRUDEL + path.slice(9)));
      if (path.startsWith('/raw/')) return give('application/octet-stream', await recording(`https://raw.githubusercontent.com/${path.slice(5)}`));
      if (q.method === 'POST' && /^\/stem\/[\w.-]+$/.test(path)) {
        await writeFile(`${OUT}stems/${path.slice(6)}.wav`, await body(q));
        console.log(`${++made}/${jobs.length} ${path.slice(6)} (${Math.round((Date.now() - began) / 1000)} s)`);
        return a.end();
      }
      if (path === '/tell/error') { errors.push(String(await body(q))); return a.end(); }
      if (path === '/tell/end') { a.end(); if (!--open) finished(); return; }
      a.writeHead(404); a.end();
    } catch { a.writeHead(500); a.end(); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const exe = browser(), started = Array.from({ length: open }, (_, i) => {
    const profile = `${OUT}browser-${process.pid}-${i}`;
    const p = spawn(exe, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--mute-audio', `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
    p.on('error', (e) => { errors.push(String(e)); finished(); });
    return { p, profile };
  });
  await Promise.race([all, new Promise((ok) => setTimeout(ok, 30 * 60000).unref())]);
  for (const { p } of started) p.kill();
  server.close(); server.closeAllConnections();
  await new Promise((ok) => setTimeout(ok, 1000));
  for (const { profile } of started) try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* still closing; it is only a temporary folder */ }
  if (made < jobs.length) errors.push(`${jobs.length - made} of ${jobs.length} were not rendered`);
  return errors;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), option = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const only = option('parts')?.split(','), windows = Number(option('windows') ?? 4);
  const jobs = chosen(args).flatMap((t) => {
    const s = readScore(t);
    if (s.problems.length) throw new Error(`${t}: ${s.problems.join('; ')} (check.mjs)`);
    return s.parts.filter((p) => !only || only.includes(p)).map((p) => ({ name: `${t}.${p}`, src: `${textOf(t)}\nstems.${p}`, cps: s.cps, bars: s.bars, before: BEFORE }));
  });
  const errors = await render(jobs, windows);
  for (const e of errors) console.error(`! ${e}`);
  process.exit(errors.length ? 1 : 0);
}
