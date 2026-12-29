// Pictures of a character set: everybody together, then each person in nine moods.
export default ({ W, H, sky, rect, words, put, shadow, moods }, people) => {
  const all = Object.values(people), s = Math.min(1, 3 / all.length), step = W / all.length, per = 3;
  const rows = Math.ceil(all.length / per), size = Math.min(1, 1.15 / Math.max(1, Math.min(per, all.length) * .42) / Math.max(1, rows * .62));
  const card = (p, i) => { const inRow = Math.min(per, all.length - Math.floor(i / per) * per), x = W * ((i % per) + .5) / inRow, y = 260 + (H - 420) * (Math.floor(i / per) + 1) / rows - 110; return p.draw({ x, y, s: size, t: 1 }) + words(p.name, x, y + 64, 56, '#2b1b45') + words(p.role || '', x, y + 122, 36, '#7a6a99'); };
  return {
    title: 'lineup', cast: {},
    scenes: [
      { id: 'ทั้งชุด', min: 1, draw: () => sky('#fdf3dc', '#f6d8c2') + words('ตัวละคร', W / 2, 150, 84, '#2b1b45') + all.map(card).join('') },
      ...all.map(p => ({ id: p.name, min: 1, draw: () => sky('#fdf3dc', '#cfe3f2') + words(p.name, W / 2, 110, 84, '#2b1b45') + ['calm', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'shock', 'sly'].map((mood, i) => { const x = 180 + (i % 3) * 360, y = 700 + Math.floor(i / 3) * 560; return p.draw({ x, y, s: .58, t: 1, mood }) + words(mood, x, y + 48, 40, '#5b4a7c'); }).join('') })),
    ],
  };
};
