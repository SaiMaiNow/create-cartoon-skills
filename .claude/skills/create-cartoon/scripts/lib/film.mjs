// The film as data: loads movie.mjs and works out when everything happens.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { engineOf, engines } from './engines.mjs';
import * as kit from '../../stage/kit.js';

export const FPS = 30, HERE = process.cwd(), at = (...p) => path.join(HERE, ...p);
const hash = x => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 14);

// ตัวละคร/ (character sets) and หนัง/ (films) stand side by side in the folder the user has open
export const project = () => {
  const dir = fs.existsSync(at('movie.mjs')) ? path.resolve('../..') : HERE;
  if (dir.split(path.sep).some(p => ['.claude', '.agents', '.opencode', '.codex', '.agent'].includes(p))) throw new Error('ห้ามเก็บงานของผู้ใช้ในโฟลเดอร์ของ agent ให้รันจากโฟลเดอร์ที่ผู้ใช้เปิดอยู่'); return dir; // the skill holds only the skill
};
export const setFile = name => path.join(project(), 'ตัวละคร', name, 'cast.mjs');
export const allSets = () => { try { return fs.readdirSync(path.join(project(), 'ตัวละคร')).filter(n => fs.existsSync(setFile(n))); } catch { return []; } };
export async function loadSet(name) {
  if (!fs.existsSync(setFile(name))) throw new Error(`ไม่มีชุดตัวละคร "${name}" ที่มี: ${allSets().join(', ') || 'ยังไม่มีเลย'}`);
  const set = (await import(pathToFileURL(setFile(name)).href)).default(kit); if (!Object.keys(set.people || {}).length) throw new Error(`ชุด "${name}" ยังไม่มีตัวละคร`);
  for (const [k, p] of Object.entries(set.people)) for (const need of ['name', 'draw']) if (!p[need]) throw new Error(`ชุด "${name}": ${k} ไม่มี ${need}`); return set;
}

export async function load(file = at('movie.mjs'), using) {
  if (!fs.existsSync(file)) throw new Error('ไม่พบ movie.mjs ต้องรันในโฟลเดอร์ของหนัง');
  const mod = await import(pathToFileURL(file).href), name = using || mod.set, film = mod.default(kit, name ? (await loadSet(name)).people : {}); film.files = { movie: file, set: name ? setFile(name) : null };
  for (const k of ['title', 'cast', 'scenes']) if (!film[k]) throw new Error(`movie.mjs ไม่มี ${k}`);
  return film;
}

/** The file of a spoken line. Same words, voice and settings = same file, so nothing is ever paid for twice. */
export const voiceOf = (film, [who, text, o = {}]) => { const c = o.tell ? { ...film.cast[who], ...film.cast[who].tell } : film.cast[who], settings = { stability: o.stability ?? c.stability ?? .5, speed: o.speed ?? c.speed ?? 1, style: o.style ?? c.style }; return { who, text, voice: c.voice, settings, file: at('voice', hash([c.voice, text, settings]) + '.' + engines[engineOf(c.voice).id].ext) }; };
/** A sound is { mixkit: 1621 }, { make: ({ sine }) => t => sine(400, t), seconds: 2 } or { file: 'sound/x.mp3' }; from and to choose a part of it. */
export const soundOf = (film, name) => { const s = film.sounds?.[name]; if (!s) throw new Error(`ไม่มีเสียงชื่อ "${name}" ใน sounds`); return { ...s, name, path: s.file ? at(s.file) : at('sound', s.mixkit ? `mixkit-${s.mixkit}.mp3` : `${name}-${hash([String(s.make), s.seconds])}.wav`) }; };
export const isLine = x => Array.isArray(x);
export const spoken = text => text.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); // without [whispers] and the like
export const everyLine = film => film.scenes.flatMap(s => (s.script || []).filter(isLine));
export const everySound = film => [...new Set(film.scenes.flatMap(s => [s.ambience, ...(s.script || []).map(x => x.sound)]).filter(Boolean))];

const THAI = new Intl.Segmenter('th', { granularity: 'word' }), MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/, wide = s => [...s].filter(c => !MARK.test(c)).length;
/** Short captions of a few words, each word with its own moment. charAt(i) gives the time of letter i. */
function captions(text, charAt, end) {
  const size = ws => wide(ws.map(w => w.text).join('')), phrases = [[]]; let i = 0;
  for (const { segment } of THAI.segment(text)) { const from = charAt(i); i += segment.length; if (!segment.trim()) phrases.push([]); else if (/^[ๆ.!?…,]+$/.test(segment) && phrases.at(-1).length) phrases.at(-1).at(-1).text += segment; else phrases.at(-1).push({ text: segment, from }); }
  const parts = phrases.filter(p => p.length).flatMap(p => { // a space is a breath, so captions change there; a long phrase is cut into even parts
    const n = Math.ceil(size(p) / 20), all = size(p), out = [[]]; let done = 0; for (const w of p) { const s = wide(w.text); if (out.length < n && done + s / 2 > all * out.length / n) out.push([]); out.at(-1).push(w); done += s; } return out;
  });
  const out = []; for (const p of parts) { const before = out.at(-1); if (before && size(before) + size(p) <= 20 && Math.min(size(before), size(p)) < 9) before.push({ text: ' ', from: p[0].from }, ...p); else out.push(p); }
  return out.map((words, k) => ({ from: words[0].from, to: out[k + 1]?.[0].from ?? end, words }));
}

/** When everything happens. recorded(line) gives { seconds, chars, mouth }, or null to guess from the length of the text. */
export function timing(film, recorded) {
  let T = 0, guessed = 0; const sounds = [], scenes = film.scenes.map(scene => {
    let t = scene.lead ?? .25, after = false, told; const lines = [];
    for (const x of scene.script || []) {
      if (typeof x === 'number') { t += x; after = false; continue; }
      if (!isLine(x)) { sounds.push({ name: x.sound, T: T + t + (x.after || 0), gain: x.gain ?? .8 }); continue; }
      const tell = !!x[2]?.tell; if (after) t += tell === told ? .16 : .32; told = tell; const text = spoken(x[1]), r = recorded(x); if (!r) guessed++;
      const seconds = r?.seconds ?? Math.max(.7, text.length / 13.5), start = t, charAt = i => start + (r?.chars ? r.chars[Math.min(i, r.chars.length - 1)] : seconds * i / text.length);
      lines.push({ who: x[0], tell, text, cut: r?.cut || 0, real: !!r, start, end: start + seconds, mouth: r?.mouth ?? Array.from({ length: Math.ceil(seconds * FPS) }, (_, i) => +(.45 + .4 * Math.sin(i * .9)).toFixed(2)), captions: captions(text, charAt, start + seconds + .12) }); t += seconds; after = true;
    }
    const dur = Math.round(Math.max(t + (scene.tail ?? .3), scene.min || 0) * FPS) / FPS, out = { id: scene.id, start: +T.toFixed(4), dur, lines }; T += dur; return out;
  });
  return { dur: +T.toFixed(4), guessed, scenes, sounds };
}
