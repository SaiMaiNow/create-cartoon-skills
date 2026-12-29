// The tools. Everything this skill needs or makes stays in the folder the user has open:
//   .local/ffmpeg/bin   ffmpeg.exe, ffprobe.exe (only this copy is used, never one from elsewhere on the computer)
//   .local/tmp          working files of the hidden browser, emptied after every use
//   .env                the keys of the voice services, one NAME=... on a line
// The browser is the one already on the computer; it is only opened, nothing is installed for it.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { project } from './film.mjs';

export const local = (...p) => path.join(project(), '.local', ...p);

export function ffmpeg(name = 'ffmpeg') {
  const f = local('ffmpeg/bin', name + '.exe'); if (!fs.existsSync(f)) throw new Error(`ไม่พบ ${name} ใน .local/ffmpeg/bin ของโฟลเดอร์นี้ รันคำสั่ง setup`); return f;
}

/** Downloads a portable ffmpeg into .local/ffmpeg. Nothing is installed in Windows. When it is cut off, the next run goes on from there. */
export async function getFfmpeg() {
  const url = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip', box = local('tmp', 'ffmpeg'), zip = local('tmp', 'ffmpeg.zip'); fs.mkdirSync(local('tmp'), { recursive: true });
  const get = async (u, headers) => { const r = await fetch(u, { headers }); if (!r.ok) throw new Error(`ดาวน์โหลดไม่ได้ (${r.status}) ${u}`); return r; };
  const sum = (await (await get(url + '.sha256')).text()).trim().split(/\s/)[0].toLowerCase(), hash = () => createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
  let have = fs.existsSync(zip) ? fs.statSync(zip).size : 0;
  if (!have || hash() !== sum) {
    const r = await get(url, have ? { range: `bytes=${have}-` } : {}).catch(e => { fs.rmSync(zip, { force: true }); throw new Error(e.message + ' รัน setup อีกครั้ง'); }); if (r.status !== 206) have = 0;
    const all = have + +r.headers.get('content-length'), f = fs.openSync(zip, have ? 'a' : 'w'); let said = Math.floor(have / all * 10);
    try { for await (const part of r.body) { fs.writeSync(f, part); have += part.length; const pc = Math.floor(have / all * 10); if (pc > said) { said = pc; console.log(`โหลด ffmpeg แล้ว ${pc * 10}%`); } } } catch { throw new Error('อินเทอร์เน็ตหลุดกลางทาง รัน setup อีกครั้งเพื่อโหลดต่อ'); } finally { fs.closeSync(f); }
    if (hash() !== sum) { fs.rmSync(zip); throw new Error('ไฟล์ ffmpeg ที่โหลดมาไม่สมบูรณ์ รัน setup อีกครั้ง'); }
  }
  fs.rmSync(box, { recursive: true, force: true }); fs.mkdirSync(box);
  execFileSync(path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe'), ['-xf', zip, '-C', box]);
  const from = path.join(box, fs.readdirSync(box)[0]); fs.mkdirSync(local('ffmpeg/bin'), { recursive: true });
  for (const f of ['bin/ffmpeg.exe', 'bin/ffprobe.exe', 'LICENSE']) fs.copyFileSync(path.join(from, f), local('ffmpeg', f));
  fs.rmSync(box, { recursive: true, force: true }); fs.rmSync(zip);
}

export function browser() {
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const f = ['BraveSoftware/Brave-Browser/Application/brave.exe', 'Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(a => roots.map(r => path.join(r, a))).find(p => fs.existsSync(p));
  if (!f) throw new Error('ไม่พบ Brave, Chrome หรือ Edge'); return f;
}

export const envFile = () => path.join(project(), '.env');
/** A key from .env of this folder, and from nowhere else. Never print it. */
export function key(name) {
  let s; try { s = fs.readFileSync(envFile(), 'utf8'); } catch { return null; }
  return s.match(new RegExp(`^\\uFEFF?[ \\t]*${name}[ \\t]*=[ \\t]*["']?([^\\r\\n"'#]+)`, 'm'))?.[1].trim() || null;
}
