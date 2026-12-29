// The services that can speak. A voice is written "service:voice", e.g. gemini:Kore; without a service it is ElevenLabs.
// To add another one, add an entry: name, note, env, ext, list() -> lines "id | about", speak({ text, voice, o }) -> { audio, from? }
import { key } from './machine.mjs';

const wait = s => new Promise(a => setTimeout(a, s * 1000));
/** One request. Tries again when the service is busy, and never shows a key in an error. */
async function ask(service, url, { headers = {}, body, raw, type = 'application/json' } = {}) {
  for (let n = 0; ; n++) {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': type } : {}), ...headers }, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) });
    if (r.ok) return raw ? Buffer.from(await r.arrayBuffer()) : r.json();
    let why = await r.text(); for (const v of Object.values(headers)) if (v.length > 12) why = why.replaceAll(v, '***');
    const rest = +(why.match(/"retryDelay":\s*"([\d.]+)s/)?.[1] || r.headers.get('retry-after') || 5 * (n + 1)); // the free plans allow only a few lines a minute
    if ((r.status === 429 || r.status >= 500) && n < 5 && rest <= 70 && !/PerDay|quota_exceeded/i.test(why)) { await wait(rest + 1); continue; }
    throw new Error(`${service} ตอบ ${r.status}: ${why.replace(/\s+/g, ' ').slice(0, 300)}`);
  }
}
const need = name => { const k = key(name); if (!k) throw new Error(`ยังไม่มี ${name} ในไฟล์ .env ของโฟลเดอร์นี้`); return k; };
const plain = text => text.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); // for services that would read [laughs] aloud
const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const eleven = (path, more) => ask('ElevenLabs', 'https://api.elevenlabs.io' + path, { ...more, headers: { 'xi-api-key': need('ELEVENLABS_API_KEY') } });
const gemini = (path, more) => ask('Gemini', 'https://generativelanguage.googleapis.com/v1beta/' + path, { ...more, headers: { 'x-goog-api-key': need('GEMINI_API_KEY') } });
const google = (path, more) => ask('Google Cloud', 'https://texttospeech.googleapis.com/v1/' + path, { ...more, headers: { 'x-goog-api-key': need('GOOGLE_TTS_API_KEY') } });
const azure = (path, more = {}) => ask('Azure', `https://${need('AZURE_SPEECH_REGION').toLowerCase().replace(/[^a-z0-9]/g, '')}.tts.speech.microsoft.com/cognitiveservices/${path}`, { ...more, headers: { 'Ocp-Apim-Subscription-Key': need('AZURE_SPEECH_KEY'), 'User-Agent': 'create-cartoon', ...more.headers } });

// the voices every Gemini key has; all of them speak Thai
const GEMINI = { หญิง: 'Achernar นุ่ม, Aoede สบายๆ, Autonoe สดใส, Callirrhoe เป็นกันเอง, Despina ลื่นไหล, Erinome ชัด, Gacrux ผู้ใหญ่, Kore หนักแน่น, Laomedeia ร่าเริง, Leda วัยรุ่น, Pulcherrima มั่นใจ, Sulafat อบอุ่น, Vindemiatrix อ่อนโยน, Zephyr สดใส', ชาย: 'Achird เป็นมิตร, Algenib แหบห้าว, Algieba ลื่นไหล, Alnilam หนักแน่น, Charon ผู้เล่า, Enceladus เสียงลม, Fenrir ตื่นเต้น, Iapetus ชัด, Orus หนักแน่น, Puck ร่าเริง, Rasalgethi ผู้เล่า, Sadachbia มีชีวิตชีวา, Sadaltager ผู้รู้, Schedar เรียบ, Umbriel สบายๆ, Zubenelgenubi ชิลๆ' };

export const engines = {
  elevenlabs: {
    name: 'ElevenLabs', env: ['ELEVENLABS_API_KEY'], ext: 'mp3', get: 'https://elevenlabs.io/app/settings/api-keys',
    note: 'แสดงอารมณ์ได้มาก คำบรรยายตรงจังหวะพูดที่สุด และทำเอฟเฟกต์เสียงได้ เสียเครดิต แผนฟรีใช้หารายได้ไม่ได้',
    list: async () => (await eleven('/v2/voices?page_size=100')).voices.map(v => [v.voice_id, v.name, [v.labels?.gender, v.labels?.age, v.labels?.descriptive].filter(Boolean).join(' '), v.category].join(' | ')),
    async speak({ text, voice, o }) {
      const mood = o.style?.split(',')[0].trim(), said = mood ? `[${mood}] ${text}` : text, // one short direction: a list of them makes it say words twice
        j = await eleven(`/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`, { body: { text: said, model_id: 'eleven_v4', language_code: 'th', seed: 11, voice_settings: { stability: o.stability, speed: o.speed } } }), a = j.alignment;
      return { audio: Buffer.from(j.audio_base64, 'base64'), said, from: a?.characters?.join('') === said ? a.character_start_times_seconds : null };
    },
  },
  gemini: {
    name: 'Google Gemini', env: ['GEMINI_API_KEY'], ext: 'wav', get: 'https://aistudio.google.com/apikey',
    note: 'สั่งน้ำเสียงเป็นคำพูดได้ มีเสียงให้เลือกมาก มีโควตาฟรีแต่จำกัดจำนวนต่อนาทีและต่อวัน และ Google นำข้อความในโควตาฟรีไปปรับปรุงบริการได้',
    async list() {
      const own = Object.entries(GEMINI).flatMap(([sex, all]) => all.split(', ').map(x => { const [id, ...about] = x.split(' '); return `${id} | ${sex} ${about.join(' ')}`; }));
      const more = (await gemini('voices?page_size=1000&language_code=th-TH')).voices || []; return [...own, ...more.map(v => [v.id, v.display_name, v.gender, v.pitch && 'pitch ' + v.pitch, v.persona, v.description].filter(Boolean).join(' | '))];
    },
    async speak({ text, voice, o }) {
      const pace = o.speed < .95 ? 'speaking slowly' : o.speed > 1.05 ? 'speaking quickly' : '', style = [o.style, pace].filter(Boolean).join(', '), body = { contents: [{ role: 'user', parts: [{ text: text.replace(/\[([^\]]*)\]/g, '<$1>'), ...(style ? { speech_metadata: { style } } : {}) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice } } } };
      for (let n = 0; n < 3; n++) { const c = (await gemini('models/gemini-3.8-flash-tts:generateContent', { body })).candidates?.[0], data = c?.content?.parts?.find(p => p.inlineData)?.inlineData.data; if (data) return { audio: Buffer.from(data, 'base64') }; } throw new Error('Gemini ไม่ส่งเสียงกลับมา ลองแก้ประโยคนี้: ' + text);
    },
  },
  google: {
    name: 'Google Cloud (Chirp 3 HD)', env: ['GOOGLE_TTS_API_KEY'], ext: 'mp3', get: 'https://console.cloud.google.com/apis/library/texttospeech.googleapis.com',
    note: 'เสียงเป็นธรรมชาติ เสียงนิ่งเหมาะกับผู้เล่า สั่งอารมณ์ไม่ได้ ฟรี 1 ล้านตัวอักษรต่อเดือน แต่ต้องผูกบัตร',
    list: async () => (await google('voices?languageCode=th-TH')).voices.map(v => `${v.name} | ${{ FEMALE: 'หญิง', MALE: 'ชาย' }[v.ssmlGender] || ''}`).sort((a, b) => b.includes('Chirp3') - a.includes('Chirp3') || a.localeCompare(b)),
    speak: async ({ text, voice, o }) => ({ audio: Buffer.from((await google('text:synthesize', { body: { input: { text: plain(text) }, voice: { languageCode: 'th-TH', name: voice }, audioConfig: { audioEncoding: 'MP3', speakingRate: o.speed } } })).audioContent, 'base64') }),
  },
  azure: {
    name: 'Microsoft Azure', env: ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'], ext: 'mp3', get: 'https://portal.azure.com',
    note: 'อ่านไทยชัด เสียงไทยแท้มีไม่กี่เสียง ส่วนใหญ่สั่งอารมณ์ไม่ได้ ฟรี 5 แสนตัวอักษรต่อเดือน แต่ต้องสมัคร Azure',
    list: async () => (await azure('voices/list')).filter(v => v.Locale === 'th-TH' || v.SecondaryLocaleList?.includes('th-TH')).sort((a, b) => (b.Locale === 'th-TH') - (a.Locale === 'th-TH')).map(v => [v.ShortName, { Female: 'หญิง', Male: 'ชาย' }[v.Gender] || '', v.Locale === 'th-TH' ? 'เสียงไทย' : 'เสียงต่างชาติที่พูดไทยได้', v.StyleList && 'style: ' + v.StyleList.join(' ')].filter(Boolean).join(' | ')),
    async speak({ text, voice, o }) {
      let inside = `<prosody rate="${Math.round((o.speed - 1) * 100)}%">${xml(plain(text))}</prosody>`; if (!voice.startsWith('th-TH')) inside = `<lang xml:lang="th-TH">${inside}</lang>`; if (/^[\w-]+$/.test(o.style || '')) inside = `<mstts:express-as style="${o.style}">${inside}</mstts:express-as>`;
      return { audio: await azure('v1', { raw: true, type: 'application/ssml+xml', headers: { 'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3' }, body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="th-TH"><voice name="${xml(voice)}">${inside}</voice></speak>` }) };
    },
  },
};

export const allKeys = Object.values(engines).flatMap(e => e.env);
export const hasKey = id => engines[id].env.every(n => key(n));
/** "gemini:Kore" -> { id: 'gemini', voice: 'Kore' } */
export function engineOf(voice = '') { const id = Object.keys(engines).find(k => voice.startsWith(k + ':')); return { id: id || 'elevenlabs', voice: id ? voice.slice(id.length + 1) : voice }; }

// only ElevenLabs makes sound effects
export const credits = async () => { const j = await eleven('/v1/user/subscription'); return { left: j.character_limit - j.character_count, plan: j.tier }; };
export const effect = s => eleven('/v1/sound-generation?output_format=mp3_44100_128', { raw: true, body: { text: s.make, duration_seconds: s.seconds || 2, prompt_influence: .5, ...(s.loop ? { loop: true, model_id: 'eleven_text_to_sound_v2' } : {}) } });
