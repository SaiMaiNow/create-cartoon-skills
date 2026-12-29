// One moment of the film as SVG text: the scene, its way in, and the caption.
import { W, H, ease, clamp, words, rect } from './kit.js';

/** What a scene's draw(s) receives. */
export function moment(scene, T) {
  const t = T - scene.start, lines = scene.lines, now = lines.find(l => t >= l.start && t < l.end);
  return {
    t, d: scene.dur, p: clamp(t / scene.dur), T,
    speaking: now && !now.tell ? now.who : null,                                     // who talks right now
    telling: now?.tell ? now.who : null,                                             // who tells the story right now, with the mouth closed
    talk: who => now && !now.tell && now.who === who ? now.mouth[Math.floor((t - now.start) * 30)] || 0 : 0, // how open that mouth is
    line: i => { const l = lines[i]; if (!l) throw new Error(`ฉาก "${scene.id}" ไม่มีประโยคที่ ${i} (มี 0-${lines.length - 1})`); return l; },
    since: i => { const l = lines[i]; if (!l) throw new Error(`ฉาก "${scene.id}" ไม่มีประโยคที่ ${i} (มี 0-${lines.length - 1})`); return t - l.start; }, // seconds since line i began, below 0 before it
  };
}

const INTO = {
  cut: () => '',
  fade: t => t < .5 ? rect(0, 0, W, H, '#0b0616', 0, { opacity: 1 - ease(t, 0, .5) }) : '',
  flash: t => t < .4 ? rect(0, 0, W, H, '#ffffff', 0, { opacity: 1 - ease(t, 0, .4) }) : '',
  circle: t => t < .55 ? `<path fill-rule="evenodd" fill="#0b0616" d="M0,0H${W}V${H}H0Z M${W / 2 - ease(t, 0, .55, 1, 1200)},860a${ease(t, 0, .55, 1, 1200)},${ease(t, 0, .55, 1, 1200)} 0 1 0 ${ease(t, 0, .55, 2, 2400)},0a${ease(t, 0, .55, 1, 1200)},${ease(t, 0, .55, 1, 1200)} 0 1 0 ${-ease(t, 0, .55, 2, 2400)},0Z"/>` : '',
  slide: t => t < .35 ? rect(0, -ease(t, 0, .35, 0, H), W, H, '#0b0616') : '',
};
export const ways = Object.keys(INTO);

const COLORS = ['#ffe066', '#8be9fd', '#ffa8c5', '#b9f6a5', '#ffc48a', '#d4bbff'];
const wide = s => [...s].filter(c => !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)).length;
function caption(film, scene, t) {
  for (const l of scene.lines) for (const c of l.captions) if (t >= c.from && t < c.to) {
    const size = Math.min(82, 900 / (wide(c.words.map(w => w.text).join('')) * .6)), who = Object.keys(film.cast).indexOf(l.who), color = l.tell ? '#ffffff' : film.cast[l.who].color || COLORS[who % COLORS.length], s = ease(t, c.from, c.from + .1, .92, 1);
    const spans = c.words.map(w => `<tspan fill="${t >= w.from ? color : l.tell ? '#b9b2cc' : '#ffffff'}">${w.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</tspan>`).join('');
    return `<g transform="translate(${W / 2} ${film.captionY || 1390}) scale(${s})"><text text-anchor="middle" dominant-baseline="central" font-family="Mitr" font-weight="600" font-size="${size.toFixed(1)}" xml:space="preserve" stroke="#1a0f2e" stroke-width="20" stroke-linejoin="round" paint-order="stroke">${spans}</text></g>`;
  }
  return '';
}

export function picture(film, time, T, label) {
  const scene = time.scenes.findLast(s => T >= s.start) || time.scenes[0], source = film.scenes.find(s => s.id === scene.id), s = moment(scene, T);
  let art; try { art = source.draw(s); } catch (e) { throw new Error(`ฉาก "${scene.id}" วินาทีที่ ${s.t.toFixed(1)}: ${e.message}`); }
  return `<rect width="${W}" height="${H}" fill="#0b0616"/>${art}${INTO[source.enter || 'cut'](s.t)}${caption(film, scene, s.t)}${label ? rect(0, 0, W, 84, '#000', 0, { opacity: .7 }) + words(`${scene.id}  ${s.t.toFixed(1)} วิ  (${T.toFixed(1)})`, W / 2, 44, 46, '#ffe066') : ''}`;
}
