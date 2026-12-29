// Opens the stage in a hidden browser and photographs it frame by frame.
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { FPS, HERE, at } from './film.mjs';
import { browser, ffmpeg, local } from './machine.mjs';

const STAGE = path.join(import.meta.dirname, '../../stage'), TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf' };
const pause = ms => new Promise(r => setTimeout(r, ms));

/** Gives fn a list of n pages; each page is photo(T, label) -> jpeg. Cleans up afterwards. */
async function studio(film, time, n, fn) {
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u === '/time.json') return r.setHeader('content-type', 'application/json').end(JSON.stringify(time));
    if (u === '/movie.mjs' || u === '/set.mjs') { r.setHeader('content-type', 'text/javascript'); const f = u === '/movie.mjs' ? film.files.movie : film.files.set; return r.end(f ? fs.readFileSync(f) : 'export default null'); }
    const base = u.startsWith('/stage/') ? STAGE : HERE, f = path.join(base, u.startsWith('/stage/') ? u.slice(7) : u); if (!f.startsWith(base + path.sep) || !fs.existsSync(f)) return r.writeHead(404).end();
    r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const homes = [], children = []; const open = home => spawn(browser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore', env: { ...process.env, TEMP: home, TMP: home } });
  fs.mkdirSync(local('tmp'), { recursive: true });
  try {
    const pages = await Promise.all(Array.from({ length: n }, async () => { // a browser each: a page behind another one is never painted
      const home = fs.mkdtempSync(local('tmp', 'browser-')); homes.push(home); children.push(open(home));
      let port; for (let i = 0; i < 150 && !port; i++) { await pause(100); try { port = fs.readFileSync(path.join(home, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} } if (!port) throw new Error('เปิดเบราว์เซอร์ไม่สำเร็จ');
      const tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(x => x.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0, problem = '';
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('ต่อกับเบราว์เซอร์ไม่ได้')); });
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') problem = m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text; const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } };
      ws.onclose = () => { for (const w of waiting.values()) w.no(new Error('เบราว์เซอร์ปิดไปกลางทาง')); };
      const call = (method, params = {}) => new Promise((ok, no) => { const mine = ++id, late = setTimeout(() => { waiting.delete(mine); no(new Error('เบราว์เซอร์ไม่ตอบภายใน 30 วินาที')); }, 30000), end = f => v => { clearTimeout(late); f(v); }; waiting.set(mine, { ok: end(ok), no: end(no) }); ws.send(JSON.stringify({ id: mine, method, params })); });
      const run = async expression => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]); return r.result.value; };
      await call('Runtime.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false }); await call('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/stage/stage.html` });
      for (let i = 0; ; i++) { await pause(50); if (problem) throw new Error(problem.split('\n')[0]); if (await run('!!window.ready')) break; if (i > 300) throw new Error('เวทีไม่พร้อม'); } await run('window.ready');
      return async (T, label) => { await run(`show(${T}, ${!!label})`); return Buffer.from((await call('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })).data, 'base64'); };
    }));
    return await fn(pages);
  } finally {
    for (const c of children) spawnSync('taskkill', ['/T', '/F', '/PID', String(c.pid)], { stdio: 'ignore' }); server.closeAllConnections(); server.close();
    for (const home of homes) for (let i = 0; i < 10; i++) { await pause(150); try { fs.rmSync(home, { recursive: true, force: true }); break; } catch {} }
  }
}

/** Single pictures: [{ T, file }] */
export const stills = (film, time, list, label) => studio(film, time, Math.min(3, list.length), async pages => { const q = [...list]; await Promise.all(pages.map(async photo => { for (let x; (x = q.shift());) fs.writeFileSync(x.file, await photo(x.T, label)); })); });

/** Three moments of every scene on sheets of 12 (sheet-1.jpg ...), one row of the story after another. */
export async function sheet(film, time, only) {
  const dir = at('sheet'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); const list = time.scenes.filter(s => !only || s.id === only).flatMap(s => [.12, .5, .88].map(p => s.start + s.dur * p)).map((T, i) => ({ T, file: path.join(dir, `f${String(i).padStart(3, '0')}.jpg`) }));
  if (!list.length) throw new Error(`ไม่มีฉาก "${only}"`); await stills(film, time, list, true);
  execFileSync(ffmpeg(), ['-v', 'error', '-y', '-i', path.join(dir, 'f%03d.jpg'), '-vf', 'scale=324:-1,tile=6x2:padding=6', '-q:v', '3', path.join(dir, 'sheet-%d.jpg')]);
  for (const x of list) fs.rmSync(x.file); return fs.readdirSync(dir).map(f => path.join(dir, f));
}

/** The whole film: every page draws its own part, then the parts and the sound are put together. */
export async function shoot(film, time, track, out) {
  const total = Math.round(time.dur * FPS), n = Math.min(4, Math.max(1, Math.floor(os.cpus().length / 3))), dir = at('parts'), part = i => path.join(dir, i + '.mp4'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let done = 0, said = 0;
  await studio(film, time, n, pages => Promise.all(pages.map(async (photo, i) => {
    const from = Math.floor(total * i / n), to = Math.floor(total * (i + 1) / n), ff = spawn(ffmpeg(), ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', part(i)], { stdio: ['pipe', 'ignore', 'inherit'] }), ended = once(ff, 'close'); ff.stdin.on('error', () => {});
    for (let f = from; f < to; f++) { if (!ff.stdin.write(await photo(f / FPS))) await Promise.race([once(ff.stdin, 'drain'), ended]); if (ff.exitCode !== null) throw new Error('ffmpeg หยุดกลางทาง'); done++; const pc = Math.floor(done / total * 10); if (pc > said) { said = pc; console.log(`วาดแล้ว ${pc * 10}%`); } }
    ff.stdin.end(); const [code] = await ended; if (code) throw new Error('ffmpeg เข้ารหัสไม่สำเร็จ');
  })));
  fs.writeFileSync(path.join(dir, 'list.txt'), Array.from({ length: n }, (_, i) => `file '${i}.mp4'`).join('\n'));
  execFileSync(ffmpeg(), ['-v', 'error', '-y', '-f', 'concat', '-i', path.join(dir, 'list.txt'), ...(track ? ['-i', track, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'copy', '-movflags', '+faststart', out]);
  const got = JSON.parse(execFileSync(ffmpeg('ffprobe'), ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,width,height,nb_read_packets,duration', '-of', 'json', out])).streams, v = got.find(s => s.codec_type === 'video'), a = got.find(s => s.codec_type === 'audio');
  if (+v.nb_read_packets !== total || v.width !== 1080 || v.height !== 1920) throw new Error(`ภาพไม่ครบ: ${v.nb_read_packets} จาก ${total} เฟรม`); if (track && Math.abs(a.duration - time.dur) > .3) throw new Error(`เสียงยาว ${a.duration} วิ แต่ภาพยาว ${time.dur} วิ`);
  fs.rmSync(dir, { recursive: true, force: true });
}
