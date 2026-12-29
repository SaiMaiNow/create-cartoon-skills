// Records the spoken lines a film still needs.
import fs from 'node:fs';
import path from 'node:path';
import { engineOf, engines, hasKey } from './engines.mjs';
import { everyLine, spoken, voiceOf } from './film.mjs';

/** Saves the sound of one line and, when the service tells it, the moment every letter is spoken beside it. */
export async function say({ text, voice, settings }, file) {
  const e = engineOf(voice), { audio, said = text, from } = await engines[e.id].speak({ text, voice: e.voice, o: settings });
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file.replace(/\w+$/, 'json'), JSON.stringify(from ? { text: said, from } : { text: said })); fs.writeFileSync(file, audio);
}

/** What still has to be made. Finished files are never made again. */
export function missing(film) {
  const lines = [...new Map(everyLine(film).map(l => voiceOf(film, l)).filter(v => !fs.existsSync(v.file)).map(v => [v.file, v])).values()], by = {};
  for (const l of lines) { const b = by[l.voice ? engineOf(l.voice).id : ''] ??= { lines: 0, letters: 0 }; b.lines++; b.letters += l.text.length; }
  return { lines, by };
}

export async function record(film) {
  const need = missing(film), queues = {}; for (const v of need.lines) (queues[engineOf(v.voice).id] ??= []).push(async () => { await say(v, v.file); console.log('เสียงพูด ', v.who, '|', spoken(v.text)); });
  for (const id of Object.keys(queues)) if (!hasKey(id)) throw new Error(`ยังไม่มี ${engines[id].env.join(' และ ')} ในไฟล์ .env ของโฟลเดอร์นี้`);
  let failed; await Promise.all(Object.entries(queues).flatMap(([id, jobs]) => Array.from({ length: id === 'gemini' ? 1 : 3 }, async () => { for (let j; !failed && (j = jobs.shift());) try { await j(); } catch (e) { failed = e; } }))); if (failed) throw failed;
}
