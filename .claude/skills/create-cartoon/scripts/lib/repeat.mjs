// A direction in front of a line, such as [quiet], sometimes makes the voice say the first words twice, or say something before the line.
// This finds where the real line starts. The recording itself is never changed.
const RATE = 16000, SIZE = 400, HOP = 160, N = 512, BANDS = 26;
const mel = f => 2595 * Math.log10(1 + f / 700), edge = Array.from({ length: BANDS + 2 }, (_, i) => Math.round(N / RATE * 700 * (10 ** ((mel(80) + (mel(7000) - mel(80)) * i / (BANDS + 1)) / 2595) - 1)));
const cos = Float64Array.from({ length: N / 2 }, (_, k) => Math.cos(2 * Math.PI * k / N)), sin = Float64Array.from({ length: N / 2 }, (_, k) => -Math.sin(2 * Math.PI * k / N)), soft = Float64Array.from({ length: SIZE }, (_, t) => .5 - .5 * Math.cos(2 * Math.PI * t / SIZE));
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= N; len *= 2) for (let i = 0; i < N; i += len) for (let k = 0, h = len / 2; k < h; k++) { const c = cos[k * N / len], s = sin[k * N / len], p = i + k, q = p + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
}

/** What every 10 ms sounds like, as 12 numbers of length 1, and whether anybody speaks in it. */
function listen(a) {
  const n = Math.max(0, Math.floor((a.length - SIZE) / HOP)), looks = [], loud = [];
  for (let i = 0; i < n; i++) {
    const power = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N); let all = 0; for (let t = 0; t < SIZE; t++) re[t] = a[i * HOP + t] * soft[t]; fft(re, im);
    for (let k = edge[0]; k <= edge[BANDS + 1]; k++) all += power[k] = re[k] ** 2 + im[k] ** 2;
    const bands = Array.from({ length: BANDS }, (_, m) => { let s = 1e-8; for (let k = edge[m]; k <= edge[m + 2]; k++) s += power[k] * (k <= edge[m + 1] ? (k - edge[m] + 1) / (edge[m + 1] - edge[m] + 1) : (edge[m + 2] - k + 1) / (edge[m + 2] - edge[m + 1] + 1)); return Math.log(s); });
    looks.push(Array.from({ length: 12 }, (_, q) => bands.reduce((s, v, m) => s + v * Math.cos(Math.PI * (q + 1) * (m + .5) / BANDS), 0))); loud.push(10 * Math.log10(all + 1e-9));
  }
  const top = loud.reduce((x, y) => Math.max(x, y), -99), on = loud.map(x => x > top - 32), count = on.filter(Boolean).length || 1;
  for (let q = 0; q < 12; q++) { let mean = 0, far = 0; looks.forEach((l, i) => { if (on[i]) mean += l[q] / count; }); looks.forEach((l, i) => { if (on[i]) far += (l[q] - mean) ** 2 / count; }); for (const l of looks) l[q] = (l[q] - mean) / (Math.sqrt(far) || 1); }
  for (const l of looks) { const size = Math.hypot(...l) || 1; for (let q = 0; q < 12; q++) l[q] /= size; } return { looks, on };
}

/** Seconds to leave out at the start, 0 when the recording is fine. a: sound at 16000 Hz; text: the line without directions; first: when the service says its first letter is spoken, or null. */
export function extraStart(a, text, first) {
  const { looks, on } = listen(a), parts = []; on.forEach((x, i) => { if (!x) return; const p = parts.at(-1); if (p && i - p[1] < 20) p[1] = i; else parts.push([i, i]); });
  const words = text.split(/\s+/).filter(Boolean).map(w => w.slice(0, 3)), twice = /ๆ/.test(text) || new Set(words).size < words.length; // the line itself says something twice
  const alike = (i, j) => { let best = -1; for (const pace of [.85, 1, 1.15]) for (let di = 0; di <= 30; di += 3) for (let dj = 0; dj <= 40; dj += 2) { let s = 0, n = 0; for (let k = 0; k < 45; k++) { const x = looks[i + di + k], y = looks[j + dj + Math.round(k * pace)]; if (!x || !y) break; for (let q = 0; q < 12; q++) s += x[q] * y[q]; n++; } if (n === 45) best = Math.max(best, s / n); } return best; };
  for (let k = parts.length - 1; k > 0; k--) {
    const rest = parts.slice(k).reduce((s, p) => s + p[1] - p[0], 0) / 100; if (rest < text.length * .05) continue; // too short to be the whole line, so what comes before belongs to it
    const early = first != null && parts[k - 1][1] / 100 < first, again = !twice && parts.slice(0, k).some(p => p[1] - p[0] > 40 && alike(p[0], parts[k][0]) > .55);
    if (early || again) return Math.max((parts[k - 1][1] + 5) / 100, parts[k][0] / 100 - .25);
  }
  return 0;
}
export { RATE };
