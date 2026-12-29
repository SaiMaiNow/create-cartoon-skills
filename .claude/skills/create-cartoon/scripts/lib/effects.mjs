// Sound effects, free and without a key: downloaded from Mixkit, or made here from a formula.
import fs from 'node:fs';
import path from 'node:path';
import { everySound, soundOf } from './film.mjs';

const RATE = 44100, SITE = 'https://mixkit.co/free-sound-effects/', TAU = Math.PI * 2;
export const listenAt = id => `https://assets.mixkit.co/active_storage/sfx/${id}/${id}-preview.mp3`;
async function get(url) {
  for (let n = 0; ; n++) {
    let r; try { r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 create-cartoon' }, signal: AbortSignal.timeout(30000) }); } catch (e) { if (n < 2) continue; throw new Error('ต่อ Mixkit ไม่ได้: ' + (e.cause?.code || e.message)); }
    if (r.ok) return r; if (r.status < 500 || n >= 2) throw new Error(`Mixkit ตอบ ${r.status}: ${url}`);
  }
}

/** What Mixkit has for an English word: [{ id, title, length }] */
export async function search(word) {
  const page = await (await get(SITE + 'discover/' + encodeURIComponent(word.trim().toLowerCase().replace(/\s+/g, '-')) + '/')).text(), parts = page.split(/data-audio-player-item-id-value="(\d+)"/), found = [];
  for (let i = 1; i < parts.length; i += 2) { const title = parts[i + 1].match(/item-grid-card__title">\s*([^<]*?)\s*</)?.[1]; if (title) found.push({ id: +parts[i], title: title.replace(/&#39;/g, "'").replace(/&amp;/g, '&'), length: parts[i + 1].match(/\b\d+:\d\d\b/)?.[0] || '' }); } return found;
}

/** What a formula can use. Everything gives the same sound every time. */
const tools = {
  sine: (hz, t) => Math.sin(TAU * hz * t),
  /** 1 between from and to, soft at both ends */
  on: (t, from, to, soft = .01) => Math.max(0, Math.min(1, (t - from) / soft, (to - t) / soft)),
  /** struck at from, half as loud every half seconds */
  decay: (t, from, half) => t < from ? 0 : .5 ** ((t - from) / half) * Math.min(1, (t - from) / .003),
  noise: (seed = 1) => { let x = seed * 2654435761 >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 2147483648 - 1; }; },
  low: hz => { let y = 0; const a = 1 - Math.exp(-TAU * hz / RATE); return x => y += (x - y) * a; },
  high: hz => { let y = 0; const a = 1 - Math.exp(-TAU * hz / RATE); return x => { y += (x - y) * a; return x - y; }; },
};
function synth({ name, make, seconds }) {
  const at = make(tools), n = Math.round(seconds * RATE), a = new Float64Array(n); let top = 0; if (typeof at !== 'function') throw new Error(`sounds.${name}: make ต้องคืนฟังก์ชันของเวลา เช่น ({ sine }) => t => sine(440, t)`);
  for (let i = 0; i < n; i++) { a[i] = at(i / RATE); if (!Number.isFinite(a[i])) throw new Error(`sounds.${name}: สูตรได้ค่าที่คำนวณไม่ได้ที่วินาที ${(i / RATE).toFixed(2)}`); top = Math.max(top, Math.abs(a[i])); }
  if (top < 1e-6) throw new Error(`sounds.${name}: สูตรนี้ไม่มีเสียง`);
  const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(a[i] / top * 28000), 44 + i * 2); return b;
}

/** What is wrong with a sound as it is written in movie.mjs, or null. */
export function wrong(s) {
  const kinds = ['mixkit', 'make', 'file'].filter(k => s[k] != null); if (typeof s.make === 'string') return 'make ที่เป็นคำบรรยายใช้ไม่ได้แล้ว ใช้ mixkit: หมายเลขเสียง (ค้นด้วยคำสั่ง mixkit) หรือ make เป็นสูตร';
  if (kinds.length !== 1) return 'ต้องมีอย่างใดอย่างหนึ่ง: mixkit, make หรือ file'; if (s.mixkit != null && !(Number.isInteger(s.mixkit) && s.mixkit > 0)) return 'mixkit ต้องเป็นหมายเลขเสียง'; if (s.make && typeof s.make !== 'function') return 'make ต้องเป็นสูตร';
  if (s.make && !(s.seconds > 0 && s.seconds <= 30)) return 'make ต้องมี seconds ไม่เกิน 30'; if (s.to != null && !(s.to > (s.from || 0))) return 'to ต้องมากกว่า from'; return null;
}
export const missingEffects = film => everySound(film).map(n => soundOf(film, n)).filter(s => !s.file && !fs.existsSync(s.path));

/** Downloads or makes every effect that is not there yet. */
export async function getEffects(film) {
  const todo = [...new Map(missingEffects(film).map(s => [s.path, s])).values()];
  await Promise.all(Array.from({ length: 3 }, async () => { for (let s; (s = todo.shift());) { const b = s.make ? synth(s) : Buffer.from(await (await get(listenAt(s.mixkit))).arrayBuffer()); fs.mkdirSync(path.dirname(s.path), { recursive: true }); fs.writeFileSync(s.path + '.tmp', b); fs.renameSync(s.path + '.tmp', s.path); console.log('เอฟเฟกต์ ', s.name, s.make ? '(สร้างเอง)' : `(Mixkit ${s.mixkit})`); } }));
}
