// Reads the recorded lines and mixes voices, effects, ambience and music into one track.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { FPS, at, soundOf, voiceOf } from './film.mjs';
import { ffmpeg } from './machine.mjs';

const SR = 44100, memory = {};
const pcm = f => memory[f] ??= (() => { if (!fs.existsSync(f)) throw new Error('ไม่พบไฟล์เสียง ' + f); const b = execFileSync(ffmpeg(), ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); })();
const loudness = a => { const w = SR / 20, e = []; for (let i = 0; i + w <= a.length; i += w) { let s = 0; for (let j = i; j < i + w; j++) s += a[j] * a[j]; e.push(Math.sqrt(s / w)); } e.sort((x, y) => x - y); return e[Math.floor(e.length * .9)] || .001; };

/** One recorded line without the silence around it: { seconds, chars, mouth, wave }, or null when it has not been recorded. */
export function recorded(film, line) {
  const v = voiceOf(film, line); if (!fs.existsSync(v.file)) return null;
  const a = pcm(v.file), top = loudness(a); let i = 0, j = a.length - 1; while (i < j && Math.abs(a[i]) < top * .08) i++; while (j > i && Math.abs(a[j]) < top * .08) j--;
  i = Math.max(0, i - SR * .03 | 0); j = Math.min(a.length, j + SR * .08 | 0); const wave = a.slice(i, j), step = SR / FPS, mouth = [];
  for (let k = 0; k < wave.length; k += step) { let s = 0, n = 0; for (let q = k | 0; q < Math.min(wave.length, k + step); q++, n++) s += wave[q] ** 2; mouth.push(+Math.min(1, Math.sqrt(s / n) / top * .8).toFixed(2)); }
  let chars = null; try { const { text, from } = JSON.parse(fs.readFileSync(v.file.replace(/\w+$/, 'json'), 'utf8')); if (from) { chars = []; let tag = 0, last = ' '; [...Array(text.length).keys()].forEach(k => { const c = text[k]; if (c === '[') tag = 1; const skip = tag || (/\s/.test(c) && /\s/.test(last)); if (c === ']') { tag = 0; return; } if (!skip) { chars.push(Math.max(0, from[k] - i / SR)); last = c; } }); } } catch {}
  return { seconds: wave.length / SR, chars, mouth, wave, gain: .17 / top };
}

/** without: names of effects that were never made */
export function mixdown(film, time, out, without = []) {
  const N = Math.ceil(time.dur * SR), mix = new Float32Array(N), voice = new Float32Array(N);
  const add = (to, a, T, gain, { len = a.length, loop = false, fade = .01 } = {}) => { const s = Math.round(T * SR), n = loop ? len : Math.min(len, a.length), f = fade * SR; for (let i = 0; i < n; i++) { const j = s + i; if (j < 0 || j >= N) continue; to[j] += a[i % a.length] * gain * Math.min(1, i / f, (n - i) / f); } };
  film.scenes.forEach((scene, k) => { let i = 0; for (const x of scene.script || []) if (Array.isArray(x)) { const r = recorded(film, x), l = time.scenes[k].lines[i++]; if (r) add(voice, r.wave, time.scenes[k].start + l.start, r.gain * (film.cast[x[0]].gain || 1)); } });
  const duck = new Float32Array(N); let y = 0; for (let i = 0; i < N; i++) { const on = Math.abs(voice[i]) > .01 ? 1 : 0; y += (on - y) * (on ? .002 : .00004); duck[i] = 1 - .55 * Math.min(1, y * 1.6); } // the rest steps back while somebody talks
  for (const s of time.sounds) { if (without.includes(s.name)) continue; const a = pcm(soundOf(film, s.name).path); add(mix, a, s.T, s.gain * .16 / loudness(a)); }
  film.scenes.forEach((scene, k) => { if (!scene.ambience || without.includes(scene.ambience) || film.scenes[k - 1]?.ambience === scene.ambience) return; let e = k; while (film.scenes[e + 1]?.ambience === scene.ambience) e++; const a = pcm(soundOf(film, scene.ambience).path), from = time.scenes[k].start, to = time.scenes[e].start + time.scenes[e].dur; add(mix, a, from, (scene.ambienceGain ?? .3) * .14 / loudness(a), { len: (to - from) * SR | 0, loop: true, fade: .5 }); });
  if (film.music) { const a = pcm(at(film.music.file)); add(mix, a.subarray((film.music.from || 0) * SR | 0), 0, (film.music.gain ?? .35) * .14 / loudness(a), { len: N, loop: true, fade: 1.2 }); }
  const b = Buffer.alloc(N * 4); for (let i = 0; i < N; i++) b.writeFloatLE(voice[i] + mix[i] * duck[i], i * 4);
  execFileSync(ffmpeg(), ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', out], { input: b, maxBuffer: 1 << 30 });
}
