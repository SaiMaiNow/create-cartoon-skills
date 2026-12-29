// ชื่อหนัง
export const set = 'ชื่อชุด'; // ชุดใน ตัวละคร/ ที่หนังเรื่องนี้ใช้

export default ({ W, H, camera, sky, rect, oval, dot, path, line, put, words, fade, glow, shadow, ease, pop, wave, rand, times, dark, light, vignette }, people) => {
  const { hero } = people;

  // ---------- สถานที่ (ใช้ซ้ำได้หลายฉาก) ----------
  const place = t => sky('#26315e', '#e58f7b') + rect(-600, 1480, 2300, 1200, '#3a2f52');

  return {
    title: 'ชื่อหนัง',
    cast: { ...people },
    sounds: {},
    scenes: [
      { id: 'open', enter: 'fade',
        script: [['hero', 'ตัวเอกเล่าประโยคแรกที่ทำให้คนหยุดดู', { tell: 1 }], ['hero', 'บทพูดจริงในฉาก']],
        draw: s => camera({ zoom: ease(s.p, 0, 1, 1, 1.12), t: s.t }, place(s.t) + hero.draw({ x: 540, y: 1520, t: s.t, talk: s.talk('hero') })) + vignette() },
    ],
  };
};
