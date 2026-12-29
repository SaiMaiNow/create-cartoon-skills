// The drawing kit. Everything here is a plain function that returns SVG text, so the same film runs in the
// browser (to draw) and in Node (to check). Nothing may depend on the clock or on Math.random: frame 300 must
// look the same every time it is drawn.

export const W = 1080, H = 1920;

// ---------- numbers and motion ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
/** 0 to 1 while t goes from a to b, soft at both ends. ease(t, 1, 2, 300, 700) goes from 300 to 700. */
export const ease = (t, a, b, from = 0, to = 1) => { const p = clamp((t - a) / (b - a)); return mix(from, to, p * p * (3 - 2 * p)); };
/** 0 to 1 with a small overshoot, for things that appear. */
export const pop = (t, a, len = .45) => { const p = clamp((t - a) / len) - 1; return t <= a ? 0 : 1 + 2.7 * p * p * p + 1.7 * p * p; };
export const wave = (t, speed = 1, size = 1, shift = 0) => Math.sin((t * speed + shift) * Math.PI * 2) * size;
/** A fixed "random" number 0..1 for i. */
export const rand = i => { const x = Math.sin(i * 91.345 + 47.853) * 24634.6345; return x - Math.floor(x); };
export const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

// ---------- colour ----------
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const blend = (a, b, p) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(mix(v, y[i], p)).toString(16).padStart(2, '0')).join(''); };
export const dark = (c, p = .18) => blend(c, '#1b1035', p);
export const light = (c, p = .18) => blend(c, '#fff6e0', p);

// ---------- shapes ----------
const n = v => typeof v === 'number' ? +v.toFixed(2) : v;
const attrs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => ` ${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${n(v)}"`).join('');
export const rect = (x, y, w, h, fill, r = 0, more = {}) => `<rect${attrs({ x, y, width: w, height: h, rx: r, fill, ...more })}/>`;
export const oval = (x, y, rx, ry, fill, more = {}) => `<ellipse${attrs({ cx: x, cy: y, rx, ry, fill, ...more })}/>`;
export const dot = (x, y, r, fill, more) => oval(x, y, r, r, fill, more);
export const path = (d, fill, more = {}) => `<path${attrs({ d, fill, ...more })}/>`;
export const line = (points, color, width = 10, more = {}) => `<path${attrs({ d: 'M' + points.map(p => p.map(n).join(',')).join('L'), fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round', ...more })}/>`;
/** Moves, scales and turns whatever is inside. sx: -1 mirrors it. */
export const put = (x, y, inside, { s = 1, sx = 1, rot = 0, o } = {}) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(s * sx)} ${n(s)})"${o === undefined ? '' : ` opacity="${n(o)}"`}>${inside}</g>`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const words = (text, x, y, size, fill = '#fff', more = {}) => `<text${attrs({ x, y, fontSize: size, fill, textAnchor: 'middle', dominantBaseline: 'central', fontFamily: 'Mitr', fontWeight: 600, ...more })}>${esc(text)}</text>`;

// Gradients carry their own definition; the id comes from the content, so two different ones never collide.
const idOf = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'g' + h.toString(36); };
const stops = list => list.map((c, i) => { const [color, o = 1] = Array.isArray(c) ? c : [c]; return `<stop offset="${n(i / (list.length - 1))}" stop-color="${color}" stop-opacity="${n(o)}"/>`; }).join('');
/** A box filled from top to bottom with the colours given. A colour can be ['#ffffff', .5] to be see-through. */
export const fade = (x, y, w, h, colors, r = 0) => { const id = idOf('v' + JSON.stringify(colors)); return `<defs><linearGradient id="${id}" x2="0" y2="1">${stops(colors)}</linearGradient></defs>` + rect(x, y, w, h, `url(#${id})`, r); };
export const glow = (x, y, r, color, o = .6) => { const id = idOf(`r${color}${n(o)}`); return `<defs><radialGradient id="${id}">${stops([[color, o], [color, o * .32], [color, 0]])}</radialGradient></defs>` + dot(x, y, r, `url(#${id})`); };
export const shadow = (x, y, w, o = .28) => oval(x, y, w, w * .16, '#140a2a', { opacity: o });

// ---------- camera ----------
/** Looks at the point (x, y) of the set. zoom 1 shows it whole. shake is in pixels. */
export const camera = ({ x = W / 2, y = H / 2, zoom = 1, rot = 0, shake = 0, t = 0 }, inside) =>
  `<g transform="translate(${n(W / 2 + wave(t, 9.1, shake))} ${n(H / 2 + wave(t, 7.7, shake, .3))}) rotate(${n(rot)}) scale(${n(zoom)}) translate(${n(-x)} ${n(-y)})">${inside}</g>`;

// ---------- weather, light, scenery (all wider than the picture, so the camera can move) ----------
export const sky = (...colors) => fade(-600, -700, W + 1200, H + 1400, colors);
export const stars = (t, count = 60, bottom = 1000) => times(count, i => dot(rand(i) * 1700 - 300, rand(i + 200) * (bottom + 300) - 300, 1.5 + rand(i + 9) * 3, '#fff8dc', { opacity: .35 + .5 * Math.abs(wave(t, .2 + rand(i) * .3, 1, rand(i + 5))) }));
export const moon = (x, y, r = 90, color = '#fff3cf') => glow(x, y, r * 4, color, .4) + dot(x, y, r, color) + dot(x - r * .3, y - r * .2, r * .16, dark(color, .1)) + dot(x + r * .3, y + r * .3, r * .22, dark(color, .1));
export const cloud = (x, y, s = 1, color = '#ffffff', o = .9) => put(x, y, oval(0, 0, 150, 52, color) + dot(-60, -34, 58, color) + dot(28, -56, 76, color) + dot(96, -20, 48, color), { s, o });
export const hills = (y, color, seed = 1, height = 220) => path(`M-600,${H + 700}L-600,${n(y)}` + times(8, i => `Q${-450 + i * 300},${n(y - height * (.5 + rand(i + seed * 13)))} ${-300 + i * 300},${n(y - rand(i + seed * 7) * height * .3)}`) + `L2100,${H + 700}Z`, color);
export const tree = (x, y, s = 1, color = '#3f8f6b', t = 0) => put(x, y, path('M-24,0Q-12,-150 -18,-300L18,-300Q14,-150 28,0Z', '#6b4a3a') + put(0, -300, dot(-92, -40, 104, dark(color, .14)) + dot(88, -56, 112, dark(color, .08)) + dot(0, -150, 146, color) + dot(-40, -196, 62, light(color, .16), { opacity: .6 }), { rot: wave(t, .22, 1.6, rand(x)) }), { s });
export const house = (x, y, { w = 380, h = 420, wall = '#d98c6a', roof = '#7b3f52', lit = 1, seed = 1 } = {}) => put(x, y, rect(-w / 2, -h, w, h, wall) + rect(w / 2 - w * .28, -h, w * .28, h, '#1b1035', 0, { opacity: .14 }) + path(`M${-w / 2 - 40},${-h + 6}L0,${-h - w * .42}L${w / 2 + 40},${-h + 6}Z`, roof)
  + times(4, i => { const on = lit && rand(i + seed * 3) > .35; return rect(-w * .34 + (i % 2) * w * .42, -h + 60 + (i >> 1) * 150, w * .26, 92, on ? '#ffdf8e' : dark(wall, .5), 10); }));
export const rain = (t, count = 90, o = .5) => `<g opacity="${n(o)}">` + times(count, i => { const y = ((rand(i) + t * (1.1 + rand(i + 4) * .5)) % 1) * 2300 - 200, x = rand(i + 50) * 1500 - 200 - y * .12; return line([[x, y], [x - 9, y + 70]], '#cfe4ff', 3); }) + '</g>';
export const snow = (t, count = 80) => times(count, i => dot(rand(i) * 1300 - 100 + wave(t, .15 + rand(i) * .1, 50, rand(i + 1)), ((rand(i + 60) + t * (.05 + rand(i + 3) * .06)) % 1) * 2100 - 90, 4 + rand(i + 8) * 9, '#ffffff', { opacity: .85 }));
export const dust = (t, count = 26, color = '#fff2c4') => times(count, i => dot(rand(i) * W + wave(t, .06, 60, rand(i)), ((rand(i + 30) - t * (.012 + rand(i + 2) * .02)) % 1 + 1) % 1 * H, 3 + rand(i + 7) * 6, color, { opacity: .15 + .3 * Math.abs(wave(t, .15, 1, rand(i + 3))) }));
export const fog = (t, y, color = '#dfe6ff', o = .3) => times(6, i => glow(((rand(i) * 1900 + t * (14 + rand(i + 2) * 22)) % 2300) - 600, y + rand(i + 4) * 160, 420 + rand(i + 6) * 240, color, o));
/** Darkens the whole picture (night, fear) or tints it. */
export const tint = (color, o) => rect(-600, -700, W + 1200, H + 1400, color, 0, { opacity: o });
export const vignette = (o = .5, color = '#120824') => { const id = idOf(`q${color}${n(o)}`); return `<defs><radialGradient id="${id}" cx=".5" cy=".45" r=".78">${stops([[color, 0], [color, 0], [color, o]])}</radialGradient></defs>` + rect(0, 0, W, H, `url(#${id})`); };
export const bubble = (text, x, y, { size = 56, fill = '#fffaf0', color = '#2b1b45', s = 1, tail = -1 } = {}) => { const w = [...text].filter(c => !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)).length * size * .6 + 90, h = size * 2; return put(x, y, rect(-w / 2, -h / 2, w, h, fill, h * .45) + path(`M${tail * w * .18},${h / 2 - 6}l${tail * 46},58l${tail * 22},-60Z`, fill) + words(text, 0, 2, size, color), { s }); };
export const phone = (x, y, inside = '', { s = 1, rot = 0, screen = '#24345e' } = {}) => put(x, y, rect(-190, -390, 380, 780, '#15121f', 56) + rect(-168, -366, 336, 732, screen, 38) + rect(-50, -350, 100, 22, '#15121f', 11) + inside, { s, rot });

// ---------- people ----------
// 0,0 is the floor between the feet; a grown-up is about 770 tall. Change size with s.
const MOODS = { // brow: tilt (+ = worried, - = angry) and height; eye: how open; mouth: + smile, - frown
  calm: { mouth: .25 }, happy: { mouth: 1, browY: -8, smileEyes: 1, blush: 1 }, laugh: { mouth: 1.2, browY: -12, smileEyes: 1, blush: 1, gape: .8 }, sad: { brow: 13, mouth: -.8, eye: .8, down: 1 }, cry: { brow: 16, mouth: -1.1, eye: .75, tears: 1 },
  angry: { brow: -17, browY: 8, mouth: -.7, eye: .85 }, scared: { brow: 15, browY: -14, mouth: -.6, stare: 1, sweat: 1, wobble: 1 }, shock: { browY: -26, stare: 1, gape: .75 }, sly: { brow: -9, mouth: .7, eye: .5, skew: 1 }, tired: { brow: 7, mouth: -.2, eye: .42, bags: 1 },
  think: { brow: -5, browY: -5, mouth: -.15, eye: .85, skew: 1 }, blank: { mouth: 0, eye: 1.1 },
};
export const moods = Object.keys(MOODS);

// Where an elbow or knee goes for a limb of two equal parts between two points.
function joint(ax, ay, bx, by, len, side) { const dx = bx - ax, dy = by - ay, d = Math.max(1, Math.hypot(dx, dy)), h = Math.sqrt(Math.max(0, len * len - d * d / 4)); return [(ax + bx) / 2 - dy / d * h * side, (ay + by) / 2 + dx / d * h * side]; }
const reach = (ax, ay, bx, by, max) => { const d = Math.hypot(bx - ax, by - ay); return d <= max ? [bx, by] : [ax + (bx - ax) / d * max, ay + (by - ay) / d * max]; };

const CAP = 'M-146,16C-172,-198 172,-198 146,16'; // the hair line every style starts from; always higher than the skull
const HAIR = {
  short: { front: CAP + 'C138,-26 122,-54 98,-70C44,-58 -48,-60 -94,-92C-118,-54 -136,-24 -146,16Z' },
  messy: { front: 'M-148,20C-176,-60 -160,-120 -120,-148L-128,-184L-78,-168L-52,-206L-8,-172L42,-208L58,-166L112,-178L112,-140C160,-108 172,-50 148,20C140,-20 128,-46 110,-62L84,-46L52,-84L18,-50L-18,-88L-54,-50L-88,-84C-120,-50 -138,-20 -148,20Z' },
  bowl: { front: CAP + 'L128,-56Q0,-82 -128,-56Z' },
  bob: { back: 'M-158,-10C-176,-200 176,-200 158,-10Q178,90 142,128Q0,150 -142,128Q-178,90 -158,-10Z', front: CAP + 'C142,-34 130,-62 114,-74Q34,-66 -26,-108Q-58,-72 -116,-66C-132,-50 -142,-20 -146,16Z' },
  long: { back: 'M-158,-10C-176,-200 176,-200 158,-10Q186,190 160,330Q0,372 -160,330Q-186,190 -158,-10Z', front: CAP + 'C140,-30 122,-62 92,-84Q20,-96 0,-104Q-20,-96 -92,-84C-122,-62 -140,-30 -146,16Z' },
  ponytail: { back: 'M96,-120C240,-160 262,20 196,170C186,60 160,-10 90,-40Z', front: CAP + 'C140,-28 122,-58 98,-76Q0,-56 -104,-78C-126,-42 -140,-14 -146,16Z' },
  bun: { back: 'M-66,-172a66,60 0 1 0 132,0a66,60 0 1 0 -132,0Z', front: CAP + 'C140,-30 120,-70 84,-92Q0,-116 -84,-92C-120,-70 -140,-30 -146,16Z' },
  bald: { front: 'M-142,20Q-156,-46 -126,-66Q-118,-20 -130,24ZM142,20Q156,-46 126,-66Q118,-20 130,24Z' },
  none: {},
};
export const hairs = [...Object.keys(HAIR), 'curly'];
const curls = (list, color) => list.map(([x, y, r]) => dot(x, y, r, color)).join('');

function face(look, p, m, t, turn) {
  const x0 = turn * 40, ink = '#2a1838', out = [], [lx, ly] = p.look || [turn * .6, m.down ? .7 : 0], shut = p.blink ?? ((t + rand(look.seed || 3) * 4) % 3.7 < .12);
  if (m.blush || look.blush) for (const d of [-1, 1]) out.push(oval(x0 + d * 84, 42, 26, 15, '#ff7d7d', { opacity: .42 }));
  for (const d of [-1, 1]) {
    const x = x0 + d * 54 * (1 - Math.abs(turn) * .12 * (d === Math.sign(turn) ? 1 : -.3)), y = 0, open = m.eye ?? 1;
    if (m.smileEyes) out.push(line([[x - 21, y + 8], [x, y - 13], [x + 21, y + 8]], ink, 10));
    else if (shut) out.push(line([[x - 20, y + 4], [x + 20, y + 4]], ink, 9));
    else if (m.stare) out.push(oval(x, y, 33, 37, '#fffdf6') + dot(x + lx * 13 + (m.wobble ? wave(t, 11, 1.6) : 0), y + ly * 13, 10, ink));
    else out.push(oval(x, y, 29, 34 * open, '#fffdf6') + oval(x + lx * 9, y + ly * 8, 18, 24 * Math.min(1, open * 1.05), look.eyes || ink) + (open > .6 ? dot(x + lx * 9 + 6, y + ly * 8 - 9, 6, '#ffffff') : '') + (open < .7 ? path(`M${x - 32},${y - 34 * open + 3}Q${x},${y - 34 * open - 12} ${x + 32},${y - 34 * open + 3}`, 'none', { stroke: ink, strokeWidth: 8, strokeLinecap: 'round' }) : ''));
    if (m.bags) out.push(path(`M${x - 20},${y + 28}q20,12 40,0`, 'none', { stroke: dark(look.skin, .3), strokeWidth: 5, strokeLinecap: 'round' }));
    const tilt = (m.brow || 0) * (m.skew && d > 0 ? -.8 : 1), by = y - 52 + (m.browY || 0) - (m.skew && d > 0 ? 12 : 0);
    out.push(line([[x - d * 24, by - tilt], [x + d * 24, by + tilt]], look.brows || dark(look.hairColor || '#3b2a3f', .1), look.old ? 13 : 10));
    if (m.tears) { const q = (t * .8 + (d > 0 ? .5 : 0)) % 1; out.push(path(`M${x + d * 8},${36 + q * 74}q-13,20 0,28q13,-8 0,-28Z`, '#8fd4ff', { opacity: 1 - q * .6 })); }
    if (look.glasses) out.push(`<circle cx="${n(x)}" cy="2" r="45" fill="#cfeaff" fill-opacity=".18" stroke="${look.glasses === true ? ink : look.glasses}" stroke-width="8"/>`);
    if (look.old) out.push(path(`M${x + d * 38},10q${d * 14},6 ${d * 20},0`, 'none', { stroke: dark(look.skin, .25), strokeWidth: 4, strokeLinecap: 'round' }));
  }
  if (look.glasses) out.push(line([[x0 - 11, 0], [x0 + 11, 0]], look.glasses === true ? ink : look.glasses, 8));
  out.push(path(`M${x0 + turn * 10 - 7},36q7,10 14,0`, 'none', { stroke: dark(look.skin, .32), strokeWidth: 6, strokeLinecap: 'round' }));
  const my = 76, open = Math.max(clamp(p.talk || 0), p.talk > .06 ? 0 : m.gape || 0), mx = x0 + (m.skew ? 12 : 0);
  if (open > .08 && (m.mouth === undefined || m.mouth < -.4)) { const w = 21 + open * 9, h = 7 + open * 25, sad = m.mouth < 0; out.push(sad ? path(`M${mx - w - 5},${my + h}Q${mx - w * .8},${my - 14} ${mx},${my - 14}Q${mx + w * .8},${my - 14} ${mx + w + 5},${my + h}Q${mx},${my + h - 9} ${mx - w - 5},${my + h}Z`, '#5a1730') : oval(mx, my + 8, w * .85, h, '#5a1730')); }
  else if (open > .08) { const w = 25 + open * 13, h = 9 + open * 31; out.push(path(`M${mx - w},${my - 6}Q${mx},${my - 13} ${mx + w},${my - 6}Q${mx + w * .85},${my + h} ${mx},${my + h}Q${mx - w * .85},${my + h} ${mx - w},${my - 6}Z`, '#5a1730') + oval(mx, my + h - 7, w * .55, h * .3, '#ff7f86')); }
  else out.push(path(`M${mx - 28},${my - (m.mouth || 0) * 5}Q${mx},${my + (m.mouth || 0) * 22} ${mx + 28},${my - (m.mouth || 0) * 5 - (m.skew ? 9 : 0)}`, 'none', { stroke: ink, strokeWidth: 9, strokeLinecap: 'round' }));
  if (look.beard) out.push(path(`M${x0 - 72},60Q${x0},50 ${x0 + 72},60Q${x0 + 62},142 ${x0},146Q${x0 - 62},142 ${x0 - 72},60ZM${x0 - 34},72Q${x0},64 ${x0 + 34},72Q${x0 + 24},100 ${x0},100Q${x0 - 24},100 ${x0 - 34},72Z`, look.beard === true ? look.hairColor : look.beard, { fillRule: 'evenodd' }));
  if (m.sweat) { const q = (t * .6) % 1; out.push(path(`M${118},${-70 + q * 60}q-15,24 0,33q15,-9 0,-33Z`, '#9fdcff', { opacity: 1 - q })); }
  return out.join('');
}

function clothes(look) {
  const c = look.topColor || '#f2a65a', two = look.accent || light(c, .55), shape = look.top === 'dress' ? 'M-76,-452Q0,-474 76,-452Q104,-444 104,-396L98,-300L158,-104Q0,-78 -158,-104L-98,-300L-104,-396Q-104,-444 -76,-452Z' : 'M-76,-452Q0,-474 76,-452Q106,-444 108,-396L114,-212Q0,-192 -114,-212L-108,-396Q-106,-444 -76,-452Z', id = idOf('c' + shape), bits = [];
  if (look.top === 'stripes') bits.push(times(4, i => rect(-170, -420 + i * 62, 340, 26, two)));
  if (look.top === 'dress') bits.push(rect(-170, -314, 340, 22, two));
  bits.push(path('M34,-480Q70,-330 52,-60L200,-60L200,-480Z', '#1b1035', { opacity: .13 }));
  if (look.top === 'hoodie') bits.push(path('M-66,-300Q0,-318 66,-300L82,-226L-82,-226Z', dark(c, .16)) + path('M-70,-456Q0,-376 70,-456Q40,-424 0,-420Q-40,-424 -70,-456Z', dark(c, .24)) + line([[-22, -418], [-24, -360]], two, 7) + line([[22, -418], [23, -352]], two, 7));
  if (look.top === 'suit') bits.push(path('M-44,-466L0,-340L44,-466Z', '#fffaf0') + path('M-10,-444L10,-444L17,-366L0,-342L-17,-366Z', two) + path('M-46,-468L-4,-330L-40,-392L-72,-404Z', dark(c, .25)) + path('M46,-468L4,-330L40,-392L72,-404Z', dark(c, .25)) + dot(0, -292, 7, dark(c, .45)) + dot(0, -252, 7, dark(c, .45)));
  if (look.top === 'school') bits.push(path('M-58,-464L0,-408L-34,-388L-78,-438Z', light(c, .7)) + path('M58,-464L0,-408L34,-388L78,-438Z', light(c, .7)) + path('M0,-404L-34,-424L-34,-384ZM0,-404L34,-424L34,-384Z', two) + rect(34, -350, 50, 44, dark(c, .08), 6));
  if (look.top === 'apron') bits.push(rect(-66, -386, 132, 220, two, 20) + line([[-60, -380], [-46, -462]], two, 12) + line([[60, -380], [46, -462]], two, 12) + rect(-38, -290, 76, 48, dark(two, .1), 10));
  if (look.top === 'vest') bits.push(path('M-90,-462L-28,-462L-10,-200L-130,-200Z', two) + path('M90,-462L28,-462L10,-200L130,-200Z', two));
  return `<defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs>` + path(shape, c) + `<g clip-path="url(#${id})">${bits.join('')}</g>`;
}

/**
 * Draws a person.
 * look: { skin, hair, hairColor, top, topColor, accent, bottom: 'pants'|'shorts'|'skirt', bottomColor, shoes, glasses, beard, old, hat, eyes, blush, size, wear(front) }
 * pose: { x, y, s, t, mood, talk, turn: -1..1, look: [x, y], tilt, lean, walk: steps per second, run, sit, back, handL: [x, y], handR: [x, y], hold, hop, blink }
 *       Hands are measured from the feet: [120, -520] is beside the face, [150, -330] is in front of the belly.
 */
export function actor(look, pose = {}) {
  const p = { x: W / 2, y: 1500, s: 1, t: 0, mood: 'calm', turn: 0, tilt: 0, lean: 0, ...pose }, L = { skin: '#f0b78e', hair: 'short', hairColor: '#3b2a3f', top: 'tee', topColor: '#f2a65a', bottom: 'pants', bottomColor: '#3d4a7a', shoes: '#fff4e2', ...look };
  if (!MOODS[p.mood]) throw new Error(`ไม่มีอารมณ์ "${p.mood}" มีแค่: ${moods.join(' ')}`); if (!HAIR[L.hair] && L.hair !== 'curly') throw new Error(`ไม่มีทรงผม "${L.hair}" มีแค่: ${hairs.join(' ')}`);
  const m = MOODS[p.mood], pace = p.run ? 2.6 : p.walk || 0, going = pace > 0, ph = p.t * pace * Math.PI, drop = p.sit ? 84 : 0, breathe = wave(p.t, .28, 3), bob = going ? Math.abs(Math.cos(ph)) * -(p.run ? 26 : 12) : breathe, out = [];
  const hipY = -228 + drop, limb = (pts, c, w) => line(pts, c, w), legs = [], arms = { L: '', R: '' };
  for (const d of [-1, 1]) { // legs
    const hx = d * 46, swing = going ? Math.sin(ph + (d > 0 ? Math.PI : 0)) : 0, up = going ? Math.max(0, Math.cos(ph + (d > 0 ? Math.PI : 0))) * (p.run ? 86 : 38) : 0;
    const fx = p.sit ? d * 74 : hx * (going ? .5 : 1) + swing * (p.run ? 104 : 62), fy = -16 - up, [kx, ky] = p.sit ? [d * 92, hipY + 34] : joint(hx, hipY, fx, fy, 112, going ? -1 : -d * .25), c = d < 0 ? L.bottomColor : dark(L.bottomColor, .12), skin = d < 0 ? L.skin : dark(L.skin, .1), bare = L.bottom !== 'pants' || L.top === 'dress';
    legs.push(limb([[hx, hipY], [kx, ky], [fx, fy - (bare ? 6 : 16)]], bare ? skin : c, bare ? 48 : 62) + (L.bottom === 'shorts' && L.top !== 'dress' ? limb([[hx, hipY], [kx, ky]], c, 70) : '') + path(`M${n(fx - 36)},${n(fy + 18)}Q${n(fx - 40)},${n(fy - 18)} ${n(fx)},${n(fy - 20)}Q${n(fx + 44 + Math.abs(p.turn) * 8)},${n(fy - 14)} ${n(fx + 44)},${n(fy + 18)}Z`, d < 0 ? L.shoes : dark(L.shoes, .1)));
  }
  const by = drop + bob; // body and head move together
  for (const [side, d] of [['L', -1], ['R', 1]]) { // arms
    const sx = d * 92, sy = -414, swing = going ? Math.sin(ph + (d > 0 ? 0 : Math.PI)) * (p.run ? 110 : 56) : 0, rest = p.sit ? [d * 74, -214] : p.run ? [d * 60 + swing, -330 + Math.abs(swing) * -.3] : [d * 126 + swing, -196 + Math.abs(swing) * -.3 + breathe], [hx, hy] = reach(sx, sy, ...(p['hand' + side] || rest), 226), up = hy < sy - 20, [ex, ey] = joint(sx, sy, hx, hy, 114, up ? d : -d);
    const c = d < 0 ? light(L.topColor || '#f2a65a', .06) : dark(L.topColor || '#f2a65a', .1), long = L.top !== 'tee' && L.top !== 'apron' && L.top !== 'dress' && L.top !== 'vest', skin = d < 0 ? L.skin : dark(L.skin, .06);
    arms[side] = line([[sx, sy + 8], [ex, ey + 8], [hx, hy + 8]], '#1b1035', 48, { opacity: .1 }) + limb([[sx, sy], [ex, ey], [hx, hy]], long ? c : skin, long ? 50 : 40) + (long ? '' : limb([[sx, sy], [mix(sx, ex, .62), mix(sy, ey, .62)]], c, 56)) + dot(hx, hy, 27, skin) + (side === 'R' && p.hold ? put(hx, hy, p.hold) : '');
  }
  // head
  const turn = clamp(p.turn, -1, 1), hair = HAIR[L.hair] || {}, hc = L.hairColor, skull = 'M-134,-14C-134,-152 134,-152 134,-14C134,92 72,140 0,140C-72,140 -134,92 -134,-14Z', head = [], curly = L.hair === 'curly';
  const behind = hair.back && !p.back ? put(0, -590, put(-turn * 12, 0, path(hair.back, dark(hc, .16))), { rot: p.tilt + wave(p.t, .17, .9) }) : ''; // long hair falls behind the body
  if (curly) head.push(curls([[-130, -40, 58], [-146, 30, 50], [130, -40, 58], [146, 30, 50], [-90, -110, 66], [90, -110, 66], [0, -140, 72]], dark(hc, .14)));
  for (const d of [-1, 1]) head.push(dot(d * 132 - turn * 22, 14, 27, dark(L.skin, .08)));
  head.push(path(skull, L.skin));
  if (p.back) head.push(path(skull, hc) + (hair.back ? path(hair.back, hc) : ''), curly ? curls([[-70, -60, 70], [70, -60, 70], [0, 20, 90], [-80, 40, 60], [80, 40, 60]], hc) : '');
  else head.push(path('M44,-128C134,-104 134,70 30,138C110,128 134,70 134,-14C134,-80 100,-116 44,-128Z', '#1b1035', { opacity: .1 }) + face(L, p, m, p.t, turn));
  if (hair.front) head.push(put(turn * 10, 0, path(hair.front, hc) + (p.back || L.hair === 'bald' ? '' : path('M-84,-112Q-40,-142 14,-140', 'none', { stroke: light(hc, .35), strokeWidth: 11, strokeLinecap: 'round', opacity: .55 }))));
  if (curly) head.push(curls([[-96, -82, 46], [-44, -112, 50], [14, -116, 52], [70, -104, 48], [110, -70, 42]], hc));
  if (L.hat === 'cap') head.push(put(turn * 10, 0, path('M-146,-52C-150,-196 150,-196 146,-52Z', L.hatColor || '#e2574c') + path(`M${-120 + turn * 60},-56Q${turn * 90},-104 ${150 + turn * 60},-56Q${turn * 90 + 10},-26 ${-120 + turn * 60},-56Z`, dark(L.hatColor || '#e2574c', .2))));
  if (L.hat === 'witch') head.push(path('M-96,-86L36,-330L96,-86Z', L.hatColor || '#4b3a78') + oval(0, -84, 196, 34, dark(L.hatColor || '#4b3a78', .15)));
  if (L.hat === 'beanie') head.push(path('M-148,-44C-160,-206 160,-206 148,-44Z', L.hatColor || '#4aa3a2') + rect(-152, -74, 304, 46, dark(L.hatColor || '#4aa3a2', .14), 22) + dot(0, -176, 30, light(L.hatColor || '#4aa3a2', .4)));

  const front = !p.back, skirt = L.bottom === 'skirt' && L.top !== 'dress' ? path(`M-108,${-236}L108,${-236}L148,${-124}Q0,-104 -148,-124Z`, L.bottomColor) : '', overhead = ['L', 'R'].filter(s => p['hand' + s] && p['hand' + s][1] < -470);
  const upper = behind + (front ? '' : arms.L + arms.R) + skirt + rect(-32, -486, 64, 56, dark(L.skin, .16), 24) + clothes(L) + (front ? ['L', 'R'].filter(s => !overhead.includes(s)).map(s => arms[s]).join('') : '') + put(0, -590, head.join(''), { rot: p.tilt + wave(p.t, .17, .9) }) + (front ? overhead.map(s => arms[s]).join('') : '') + (L.wear ? L.wear(front) : '');
  out.push(put(0, 0, legs.join(''))); out.push(put(0, by, upper, { rot: p.lean + (p.run ? 7 : 0) }));
  const size = p.s * (L.size || 1); return put(p.x, p.y, shadow(0, 6, 150 * (1 - clamp((p.hop || 0) / 500, 0, .6))) + put(0, -(p.hop || 0), out.join('')), { s: size, sx: p.flip ? -1 : 1 });
}
