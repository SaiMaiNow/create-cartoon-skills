// node cartoon.mjs <command>      doctor, setup, voices, sets, newset, lineup and new run in the folder the user has open; the rest inside the folder of a film
//   doctor            is everything here?
//   setup             puts ffmpeg into .local/ and a .env with empty names for the keys in this folder, only what is missing (a download of about 120 MB)
//   sets              character sets made before, with who is in them
//   newset "name"     a new character set: ตัวละคร/<name>/cast.mjs
//   lineup "name"     a picture of everybody in the set, and one of each person's faces
//   new "name" [set]  a film: หนัง/<name>/movie.mjs
//   engines           the voice services, and which of them have a key
//   voices <service>  Thai voices of that service (free)
//   mixkit <word>     free sound effects for an English word
//   check             reads the whole film, lists mistakes, length and what the voices will take (free)
//   say who "text" [voice]   one short test of a voice, into try/
//   voice             records the lines that are missing (costs credits or quota) and gets the effects (free)
//   sounds            gets the effects only: downloads from Mixkit or makes them (free)
//   sheet [scene]     three pictures of every scene
//   shot 12.5,14      full-size pictures at these seconds
//   film [--silent]   the finished mp4
import fs from 'node:fs';
import path from 'node:path';
import { allSets, at, everyLine, everySound, isLine, load, loadSet, project, setFile, soundOf, spoken, timing, voiceOf } from './lib/film.mjs';
import { browser, envFile, ffmpeg, getFfmpeg } from './lib/machine.mjs';
import { allKeys, credits, engineOf, engines, hasKey } from './lib/engines.mjs';
import { missing, record, say } from './lib/voice.mjs';
import { getEffects, listenAt, missingEffects, search, wrong } from './lib/effects.mjs';
import { mixdown, recorded } from './lib/sound.mjs';
import { sheet, shoot, stills } from './lib/shoot.mjs';
import { picture, ways } from '../stage/picture.js';

const [cmd, ...args] = process.argv.slice(2), clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
try { project(); } catch (e) { console.error('ผิดพลาด: ' + e.message); process.exit(1); } // nothing of the user's is ever written inside .claude
const film = ['doctor', 'setup', 'new', 'engines', 'voices', 'sets', 'newset', 'lineup', 'mixkit'].includes(cmd) || !cmd ? null : await load().catch(e => { console.error('ผิดพลาดใน movie.mjs: ' + (e.stack || e).split('\n').slice(0, 3).join('\n')); process.exit(1); });

function mistakes() {
  const bad = [], look = [], ids = new Set();
  for (const s of film.scenes) {
    if (!s.id || ids.has(s.id)) bad.push(`ฉาก "${s.id}" ไม่มีชื่อหรือชื่อซ้ำ`); ids.add(s.id); if (typeof s.draw !== 'function') bad.push(`ฉาก "${s.id}" ไม่มี draw`); if (s.enter && !ways.includes(s.enter)) bad.push(`ฉาก "${s.id}" enter มีแค่: ${ways.join(' ')}`);
    for (const x of s.script || []) if (isLine(x)) {
      if (!film.cast[x[0]]) { bad.push(`ฉาก "${s.id}" ไม่มี "${x[0]}" ใน cast`); continue; } const text = spoken(x[1] || ''); if (!text) bad.push(`ฉาก "${s.id}" มีประโยคว่าง`);
      if (/[0-9๐-๙]/.test(text)) look.push(`เขียนตัวเลขเป็นคำอ่าน: ${text}`); if (text.length > 95) look.push(`ยาว ${text.length} ตัวอักษร ควรแบ่ง: ${text}`);
    } else if (typeof x !== 'number' && !x?.sound) bad.push(`ฉาก "${s.id}" มีบรรทัดใน script ที่อ่านไม่ออก: ${JSON.stringify(x)}`);
  }
  for (const [k, c] of Object.entries(film.cast)) if (!c.voice && everyLine(film).some(l => l[0] === k)) look.push(`cast.${k} ยังไม่มี voice (ดูรายชื่อด้วยคำสั่ง engines และ voices)`);
  for (const n of everySound(film)) try { const s = soundOf(film, n); if (s.file && !fs.existsSync(s.path)) bad.push(`ไม่พบไฟล์ ${s.file}`); const w = wrong(s); if (w) bad.push(`sounds.${n}: ${w}`); } catch (e) { bad.push(e.message); }
  if (film.music && !fs.existsSync(at(film.music.file))) bad.push(`ไม่พบไฟล์เพลง ${film.music.file}`); if (bad.length) return { bad, look };
  const time = timing(film, l => film.cast[l[0]].voice ? recorded(film, l) : null);
  for (const s of time.scenes) { // draw a few moments without a screen
    for (const p of [0, .03, .25, .5, .75, .99]) try { const art = picture(film, time, s.start + s.dur * p), odd = art.match(/.{0,50}(NaN|undefined|\[object).{0,30}/); if (odd) { bad.push(`ฉาก "${s.id}" วินาทีที่ ${(s.dur * p).toFixed(1)} มีค่าที่คำนวณไม่ได้: ...${odd[0]}...`); break; } } catch (e) { bad.push(e.message); break; }
    for (const l of s.lines) { const at = `${clock(s.start + l.start)} ${l.text}`, slow = (l.end - l.start) / l.text.length; if (l.cut) look.push(`ตัดเสียงที่พูดเกินมาก่อนประโยค ${l.cut.toFixed(1)} วิ ให้ผู้ใช้ฟังที่ ${at}`); else if (l.real && l.text.length > 12 && slow > .13) look.push(`พูดนานผิดปกติ อาจมีคำซ้ำ ให้ผู้ใช้ฟังที่ ${at}`); }
    if (s.dur > 14) look.push(`ฉาก "${s.id}" ยาว ${s.dur.toFixed(0)} วิ เปลี่ยนมุมหรือแบ่งฉาก`);
  }
  if (time.dur > 180) look.push(`หนังยาว ${clock(time.dur)} เกิน 3 นาที`); return { bad, look, time };
}
const stop = m => { console.error('ผิดพลาด: ' + m); process.exitCode = 1; };
const clean = s => (s || '').replace(/[\\/:*?"<>|']/g, '').trim(), blank = f => fs.readFileSync(path.join(import.meta.dirname, f), 'utf8');
const ready = () => { const r = mistakes(); if (r.bad.length) throw new Error('\n' + r.bad.join('\n')); return r.time; };

const commands = {
  doctor() { const test = (name, f) => { try { const v = f(); console.log('มี   ', name, typeof v === 'string' ? v : ''); } catch (e) { console.log('ขาด  ', name, '->', e.message); process.exitCode = 1; } }; test('Node ' + process.versions.node, () => { if (+process.versions.node.split('.')[0] < 22) throw new Error('ต้องเป็นรุ่น 22 ขึ้นไป'); }); test('ffmpeg', () => { ffmpeg('ffprobe'); return path.relative(process.cwd(), ffmpeg()); }); test('เบราว์เซอร์', () => path.basename(browser())); test('คีย์เสียง', () => { const have = Object.keys(engines).filter(hasKey); if (!have.length) throw new Error('ใส่คีย์ของบริการเสียงอย่างน้อยหนึ่งเจ้าในไฟล์ ' + envFile()); return have.join(' '); }); },
  async setup() { const old = fs.existsSync(envFile()) ? fs.readFileSync(envFile(), 'utf8') : '', add = allKeys.filter(n => !new RegExp(`^\\uFEFF?[ \\t]*${n}[ \\t]*=`, 'm').test(old)); if (add.length) fs.appendFileSync(envFile(), (old && !old.endsWith('\n') ? '\n' : '') + add.map(n => n + '=\n').join('')); // what is there already is never touched
    try { ffmpeg(); ffmpeg('ffprobe'); } catch { console.log('กำลังดาวน์โหลด ffmpeg'); await getFfmpeg(); } commands.doctor(); },
  async new() { const name = clean(args[0]), set = args[1]; if (!name) throw new Error('ใส่ชื่อหนังด้วย'); if (set) await loadSet(set); const dir = path.resolve('หนัง', name); if (fs.existsSync(dir)) throw new Error('มีหนังชื่อนี้แล้ว: ' + dir); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'movie.mjs'), blank('blank.mjs').replaceAll('ชื่อหนัง', () => name).replace('ชื่อชุด', () => set || '')); console.log(dir); },
  async sets() { const names = allSets(); if (!names.length) return console.log('ยังไม่มีชุดตัวละคร'); for (const n of names) try { const s = await loadSet(n); console.log(`${n}: ${s.about || ''}`); for (const [k, p] of Object.entries(s.people)) console.log(`   ${k} | ${p.name} | ${p.role || ''} | ${p.about || ''}${p.voice ? '' : ' | ยังไม่มีเสียง'}`); } catch (e) { console.log(`${n}: เปิดไม่ได้ ${e.message}`); } },
  newset() { const name = clean(args[0]); if (!name) throw new Error('ใส่ชื่อชุดด้วย'); const f = setFile(name); if (fs.existsSync(f)) throw new Error('มีชุดนี้แล้ว: ' + f); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, blank('blank-cast.mjs').replace('ชื่อชุด', () => name)); console.log(f); },
  async lineup() { const name = args[0]; await loadSet(name || ''); const show = await load(path.join(import.meta.dirname, '../stage/lineup.mjs'), name), time = timing(show, () => null), dir = path.dirname(setFile(name)); const jobs = time.scenes.map(s => ({ T: s.start + .5, file: path.join(dir, `ภาพ ${s.id}.jpg`) })); await stills(show, time, jobs); console.log(jobs.map(j => j.file).join('\n')); },
  engines() { for (const [id, e] of Object.entries(engines)) console.log(`${id} | ${e.name} | ${hasKey(id) ? 'มีคีย์แล้ว' : `ยังไม่มีคีย์ (${e.env.join(' ')}) ขอได้ที่ ${e.get}`} | ${e.note}`); },
  async voices() { const id = args[0]; if (!engines[id]) throw new Error('เลือกบริการเสียง: voices ' + Object.keys(engines).join(' | ')); console.log((await engines[id].list()).map(v => id + ':' + v).join('\n')); },
  async mixkit() { const word = args.join(' '); if (!/^[\w\s-]+$/.test(word)) throw new Error('ใส่คำค้นภาษาอังกฤษ เช่น mixkit truck'); const found = await search(word); if (!found.length) return console.log('ไม่เจอ ลองคำอื่นที่สั้นหรือกว้างกว่านี้'); console.log(found.map(f => `${f.id} | ${f.title} | ${f.length} | ${listenAt(f.id)}`).join('\n')); },
  async sounds() { ready(); await getEffects(film); console.log('เอฟเฟกต์ครบแล้ว'); },
  async check() {
    const { bad, look, time } = mistakes(); for (const m of bad) console.log('ผิด    ' + m); for (const m of look) console.log('ควรดู  ' + m); if (bad.length) { process.exitCode = 1; return; }
    console.log(`ยาว ${clock(time.dur)}${time.guessed ? ' (เดาจากบท ' + time.guessed + ' ประโยค)' : ''} ${time.scenes.length} ฉาก เล่า ${time.scenes.flatMap(s => s.lines).filter(l => l.tell).length} ประโยค พูด ${time.scenes.flatMap(s => s.lines).filter(l => !l.tell).length} ประโยค`); console.log(time.scenes.map(s => `  ${clock(s.start)}  ${s.dur.toFixed(1)} วิ  ${s.id}`).join('\n'));
    const m = missing(film), fx = missingEffects(film); if (!m.lines.length && !fx.length) return console.log('เสียงครบแล้ว');
    for (const [id, b] of Object.entries(m.by)) console.log(`ต้องอัดเสียงพูด ${b.lines} ประโยค ${b.letters} ตัวอักษร ${id ? 'ด้วย ' + engines[id].name + (hasKey(id) ? '' : ' (ยังไม่มีคีย์)') : '(ยังไม่ได้เลือกเสียง)'}`);
    if (fx.length) console.log(`เอฟเฟกต์ที่ยังไม่มี ${fx.length} เสียง จะโหลดจาก Mixkit หรือสร้างให้เองตอนรัน voice, sounds หรือ film (ฟรี)`);
    if (hasKey('elevenlabs') && m.by.elevenlabs) { const c = await credits(); console.log(`เครดิต ElevenLabs เหลือ ${c.left} (แผน ${c.plan}) ใช้ราว 1 เครดิตต่อตัวอักษร`); }
  },
  async say() { const [who, text, id] = args; if (!film.cast[who] || !text) throw new Error('ใช้แบบนี้: say ชื่อในcast "ประโยค" [เสียง]'); const v = voiceOf(film, [who, text]), voice = id || v.voice; if (!voice) throw new Error('ยังไม่ได้เลือกเสียง'); const f = at('try', `${who}-${voice.replace(/[^\w-]+/g, '-')}.${engines[engineOf(voice).id].ext}`); await say({ ...v, voice }, f); console.log(f); },
  async voice() { ready(); const none = Object.entries(film.cast).filter(([k, c]) => !c.voice && everyLine(film).some(l => l[0] === k)); if (none.length) throw new Error('ยังไม่มี voice: ' + none.map(x => x[0]).join(' ')); await record(film); await getEffects(film); console.log('เสียงพูดครบแล้ว'); for (const m of mistakes().look) console.log('ควรดู  ' + m); },
  async sheet() { console.log((await sheet(film, ready(), args[0])).join('\n')); },
  async shot() { const time = ready(), list = String(args[0] || 0).split(',').map(Number); fs.mkdirSync(at('shot'), { recursive: true }); const jobs = list.map(T => ({ T, file: at('shot', T + '.jpg') })); await stills(film, time, jobs); console.log(jobs.map(j => j.file).join('\n')); },
  async film() {
    const time = ready(), silent = args.includes('--silent'); if (!silent) { const m = missing(film); if (!m.lines.length) await getEffects(film); else throw new Error(`ยังไม่ได้อัดเสียง ${m.lines.length} ประโยค รัน voice ก่อน หรือใช้ film --silent ดูภาพอย่างเดียว`); }
    const out = at(path.basename(process.cwd()) + (silent ? ' (ไม่มีเสียง)' : '') + '.mp4'), track = silent ? null : at('sound.wav'); if (track) mixdown(film, time, track); await shoot(film, time, track, out); if (track) fs.rmSync(track); console.log(`${out}\nยาว ${clock(time.dur)} 1080x1920 ${(fs.statSync(out).size / 1e6).toFixed(0)} MB`);
  },
};
if (!Object.hasOwn(commands, cmd || '')) { console.log('คำสั่ง: ' + Object.keys(commands).join(' ')); process.exitCode = 1; } else try { await commands[cmd](); } catch (e) { stop(e.message); }
