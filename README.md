# create-cartoon

Skill สำหรับ AI agent ทำหนังการ์ตูน 2D แนวตั้ง 1080x1920 ยาว 1-3 นาที มีเสียงพูดไทย คำบรรยาย และเอฟเฟกต์เสียง บทเป็นแบบตัวเอกเล่าเรื่องเอง สลับกับบทพูดจริงของตัวละคร คุณเป็นผู้กำกับ agent ช่วยออกแบบตัวละคร เสนอเรื่อง เขียนบท วาดภาพ และทำออกมาเป็น mp4

ใช้ได้กับ Claude Code, Codex, OpenCode และ Antigravity

## สิ่งที่ต้องมี

- Windows
- [Node.js](https://nodejs.org) รุ่น 22 ขึ้นไป
- Brave, Chrome หรือ Edge
- คีย์ของบริการเสียงอย่างน้อยหนึ่งเจ้า (ใช้ตอนทำเสียงเท่านั้น)

## เริ่มใช้

1. โหลด repo นี้ แล้วเปิดทั้งโฟลเดอร์ด้วย agent ที่ใช้

   ```
   git clone https://github.com/SaiMaiNow/create-cartoon-skills
   ```

2. เตรียมเครื่องมือ คำสั่งนี้โหลด ffmpeg ราว 120 MB ไว้ใน `.local/` ของโฟลเดอร์นี้ และสร้างไฟล์ `.env` ไม่ได้ติดตั้งอะไรลงเครื่อง

   ```
   node .claude/skills/create-cartoon/scripts/cartoon.mjs setup
   ```

3. เรียก skill ด้วย `/create-cartoon` (Codex ใช้ `$create-cartoon`) หรือพิมพ์ว่า "อยากทำการ์ตูน"

## ทำงานอย่างไร

1. **ตัวละคร** ถ้ายังไม่มี agent จะถามเพื่อออกแบบตัวเอกและคนอื่นๆ แล้ววาดให้ดู ถ้ามีชุดเดิมอยู่ จะถามว่าใช้ชุดเดิมหรือสร้างใหม่
2. **หัวข้อ** ถามแล้วเสนอ 3 เรื่องให้เลือก
3. **บท** ให้คุณอ่านและตกลงก่อน
4. **เสียง** ให้เลือกบริการเสียง และบอกปริมาณที่ต้องใช้ก่อนอัด
5. **ภาพและ mp4**

## บริการเสียง

ใส่คีย์ในไฟล์ `.env` เฉพาะเจ้าที่ใช้

| บริการ | ชื่อคีย์ | จุดเด่น |
|---|---|---|
| [ElevenLabs](https://elevenlabs.io/app/settings/api-keys) | `ELEVENLABS_API_KEY` | แสดงอารมณ์ได้มาก แผนฟรีใช้หารายได้ไม่ได้ |
| [Google Gemini](https://aistudio.google.com/apikey) | `GEMINI_API_KEY` | สั่งน้ำเสียงเป็นคำพูดได้ มีโควตาฟรี |
| [Google Cloud](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com) | `GOOGLE_TTS_API_KEY` | เสียงนิ่งเป็นธรรมชาติ เหมาะกับผู้เล่า |
| [Microsoft Azure](https://portal.azure.com) | `AZURE_SPEECH_KEY` `AZURE_SPEECH_REGION` | อ่านไทยชัด |

ราคา โควตา และเงื่อนไขการใช้เชิงพาณิชย์ ให้ดูจากหน้าเว็บของแต่ละเจ้า

## เอฟเฟกต์เสียง

ฟรีและไม่ต้องใช้คีย์ โหลดจาก [Mixkit](https://mixkit.co/free-sound-effects/) หรือให้ agent สร้างเองด้วยสูตร เสียงของ Mixkit ใช้ในคลิปได้ แต่[ห้ามแจกไฟล์เสียงเดี่ยวๆ](https://mixkit.co/license/modal/sfxFree/)

## โฟลเดอร์

| | |
|---|---|
| `.claude/skills/create-cartoon/` | ตัว skill |
| `.agents/skills/create-cartoon/` | ทางเข้าสำหรับ agent อื่น ชี้ไปที่ตัว skill |
| `ตัวละคร/` `หนัง/` | งานของคุณ ไม่ถูกส่งขึ้น git |
| `.env` `.local/` | คีย์และเครื่องมือ ไม่ถูกส่งขึ้น git |

ถ้าจะใส่ skill ในโปรเจกต์อื่น ให้คัดลอกทั้ง `.claude/skills/create-cartoon` และ `.agents/skills/create-cartoon` และใส่ `.env` กับ `.local/` ใน `.gitignore` ของโปรเจกต์นั้นด้วย

## ฟอนต์

[Mitr](https://fonts.google.com/specimen/Mitr) ใช้ภายใต้ SIL Open Font License ดู [OFL.txt](.claude/skills/create-cartoon/stage/OFL.txt)
