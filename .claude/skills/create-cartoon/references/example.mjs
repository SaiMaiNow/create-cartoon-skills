// ร่มใบบัว: หนังตัวอย่าง 5 ฉาก ดูวิธีใช้ชุดวาด การเปลี่ยนมุมกล้อง และการให้ท่าทางตรงกับคำพูด
export const set = 'ฟ้ากับกบ'; // ตัวละครอยู่ใน example-cast.mjs

export default ({ W, H, camera, sky, hills, tree, rain, fog, rect, oval, dot, path, line, put, words, fade, glow, shadow, ease, pop, wave, rand, times, dark, light, tint, vignette }, people) => {
  const { fah, frog } = people;
  const lotus = (x, y, s, rot = 0) => put(x, y, line([[0, 0], [10, 330]], '#3c8a50', 18) + path('M-250,20C-240,-120 -90,-170 0,-150C90,-170 240,-120 250,20Q130,-16 0,14Q-130,-16 -250,20Z', '#57b368') + times(5, i => line([[0, -146], [-190 + i * 95, 0]], '#7fd08a', 6)), { s, rot });

  const stopSign = put(860, 1500, rect(-9, -640, 18, 640, '#5b5f7d') + rect(-86, -760, 172, 172, '#ffd25e', 30) + rect(-54, -724, 108, 72, '#35457c', 14) + dot(-32, -632, 13, '#35457c') + dot(32, -632, 13, '#35457c'));
  const roadside = (t, dawn = 0) => sky(dawn ? '#6fb7e8' : '#2b3566', dawn ? '#ffe3b0' : '#7d86b8') + hills(1130, dawn ? '#c3dc8a' : '#46568a', 2) + hills(1260, dawn ? '#a9cc74' : '#38477a', 5, 160) + tree(120, 1500, 1.15, dawn ? '#4da06a' : '#3b6c70', t) + tree(1010, 1480, .9, dawn ? '#58ad72' : '#35626b', t) + rect(-600, 1480, 2300, 1200, dawn ? '#c9b18c' : '#4b4d78') + rect(-600, 1480, 2300, 18, '#ffffff', 0, { opacity: .16 }) + stopSign;
  const puddles = t => [[260, 1660, 170], [760, 1730, 220]].map(([x, y, r], i) => oval(x, y, r, r * .2, '#a9c3f0', { opacity: .35 }) + times(3, k => { const q = (t * .9 + k / 3 + i * .2) % 1; return oval(x + (rand(k + i * 5) - .5) * r, y, q * 60, q * 13, 'none', { stroke: '#e8f1ff', strokeWidth: 4, opacity: 1 - q }); })).join('');

  return {
    title: 'ร่มใบบัว',
    cast: { ...people }, // ฟ้าเป็นทั้งคนเล่า (tell) และคนพูดในฉาก
    sounds: { rain: { mixkit: 2393 }, hop: { seconds: .5, make: ({ sine, decay, noise, high }) => { const n = noise(3), wet = high(2500); return t => sine(300 + 700 * t, t) * decay(t, 0, .06) + wet(n()) * decay(t, .16, .03) * .5; } } },
    scenes: [
      { id: 'rain', enter: 'fade', ambience: 'rain', // ภาพกว้าง กล้องค่อยๆ เข้าหา
        script: [['fah', 'วันที่ฝนตกหนักที่สุดในรอบปี ฉันลืมเอาร่มมา', { tell: 1 }]],
        draw: s => camera({ x: 540, y: ease(s.p, 0, 1, 960, 1080), zoom: ease(s.p, 0, 1, 1, 1.22) }, roadside(s.t) + fah.draw({ x: 500, y: 1560, t: s.t, mood: 'sad', handL: [-138, -570], handR: [138, -570] }) + puddles(s.t)) + rain(s.t) + vignette(.55) },
      { id: 'face', ambience: 'rain', // หน้าใกล้ ตาหันไปหาเสียง
        script: [['fah', 'รถเมล์ก็ไม่มา ชุดก็เปียก วันนี้แย่ที่สุดเลย'], { sound: 'hop' }, .5, ['fah', 'แล้วฉันก็ได้ยินเสียงนั้น', { tell: 1 }]],
        draw: s => { const heard = ease(s.since(0), s.line(0).end - s.line(0).start + .1, s.line(0).end - s.line(0).start + .35); return camera({ x: 540, y: 1060, zoom: 1.9 }, roadside(s.t) + fah.draw({ x: 540, y: 1560, t: s.t, mood: s.telling ? 'scared' : heard > .5 ? 'shock' : 'cry', talk: s.talk('fah'), turn: heard * .7, look: [heard, heard * .8] })) + rain(s.t) + vignette(.55); } },
      { id: 'frog', ambience: 'rain', // มุมต่ำ กบกระโดดเข้ามาแล้วยื่นใบบัว
        script: [.4, ['frog', 'เอานี่ไปสิ บ้านฉันมีเป็นร้อยใบ'], .2],
        draw: s => { const go = ease(s.t, 0, .5), up = pop(s.since(0), .2, .6), x = 600 + (1 - go) * 620; return camera({ x: 600, y: 1390, zoom: 1.45 }, roadside(s.t) + puddles(s.t) + lotus(x + 172 * 1.3, 1590 - (190 + up * 190) * 1.3 - 60, up * .82, -12 + wave(s.t, .4, 3)) + frog.draw({ x, y: 1600, s: 1.3, t: s.t, talk: s.talk('frog'), hop: Math.sin(go * Math.PI) * 170, arm: up })) + rain(s.t) + vignette(.5); } },
      { id: 'share', ambience: 'rain', // ทั้งสองใต้ใบเดียวกัน
        script: [['fah', 'งั้นมายืนด้วยกันนะ จะได้ไม่เปียกทั้งคู่'], ['frog', 'แต่ฉันเป็นกบนะ'], .5, ['fah', 'ฉันลืมไปเลยว่ากบชอบฝน', { tell: 1 }], .3],
        draw: s => camera({ x: 520, y: 1160, zoom: 1.25 }, roadside(s.t) + puddles(s.t) + fah.draw({ x: 400, y: 1600, t: s.t, mood: s.t > s.line(1).start && !s.telling ? 'laugh' : 'happy', talk: s.talk('fah'), turn: .5, handR: [140, -560] }) + lotus(526, 950, 1.25, 4 + wave(s.t, .25, 2)) + frog.draw({ x: 720, y: 1620, s: .95, t: s.t, talk: s.talk('frog') })) + rain(s.t, 90, .35) + vignette(.4) },
      { id: 'sun', enter: 'circle', // แสงเปลี่ยน = เรื่องเปลี่ยน
        script: [['fah', 'ตั้งแต่วันนั้น ฉันก็ลืมร่มทุกวัน', { tell: 1 }], .4, ['fah', 'โดยตั้งใจ', { tell: 1 }], .9],
        draw: s => camera({ x: 540, y: 1000, zoom: ease(s.p, 0, 1, 1.25, 1) }, roadside(s.t, 1) + glow(840, 300, 520, '#fff2b8', .9) + dot(840, 300, 100, '#fff6d6') + fah.draw({ x: 400, y: 1590, t: s.t, mood: 'happy', turn: .4, handR: [150 + wave(s.t, 1.6, 30), -640] }) + frog.draw({ x: 720, y: 1610, t: s.t, mood: 'happy', hop: Math.abs(wave(s.t, .9, 90)) })) + vignette(.2) },
    ],
  };
};
