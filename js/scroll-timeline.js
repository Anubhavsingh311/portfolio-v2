// Pure logic: scroll position -> camera, marble and station progress. No rendering, no three.js.
import { GATE, FRAUD } from './content.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const RAD = Math.PI / 180;

// y = deck height, a = angle round the column (degrees), dwell = share of total scroll
export const STATION_LAYOUT = [
  { y: 30, a: 0, dwell: [0.0, 0.08] },
  { y: 26, a: 70, dwell: [0.12, 0.23] },
  { y: 22, a: 140, dwell: [0.26, 0.39] },
  { y: 18, a: 210, dwell: [0.42, 0.52] },
  { y: 14, a: 280, dwell: [0.55, 0.65] },
  { y: 10, a: 350, dwell: [0.68, 0.76] },
  { y: 6, a: 420, dwell: [0.79, 0.86] },
  { y: 0.5, a: 480, dwell: [0.9, 1.0] },
];
export const DECK_RADIUS = 4.2;

export function segmentAt(s) {
  s = clamp(s);
  for (let i = 0; i < STATION_LAYOUT.length; i++) {
    const [a, b] = STATION_LAYOUT[i].dwell;
    if (s <= b) {
      if (s >= a) return { type: 'station', i, p: clamp((s - a) / (b - a)) };
      const prev = STATION_LAYOUT[i - 1].dwell[1];
      return { type: 'travel', i: i - 1, q: (s - prev) / (a - prev) };
    }
  }
}
// Keep the current station through small reversals around a travel midpoint.
export function activeStation(segment, previous) {
  const { i, q } = segment;
  if (q === undefined) return i;
  const threshold = previous === i ? 0.54 : previous === i + 1 ? 0.46 : 0.5;
  return q >= threshold ? i + 1 : i;
}
export const polar = (a, r, y) => [r * Math.sin(a * RAD), y, r * Math.cos(a * RAD)];
// Deck-local point (x right, y up, z towards the viewer) to world space
export function toWorld(i, [x, y, z]) {
  const st = STATION_LAYOUT[i],
    c = polar(st.a, DECK_RADIUS, st.y),
    s = Math.sin(st.a * RAD),
    k = Math.cos(st.a * RAD);
  return [c[0] + k * x + s * z, c[1] + y, c[2] - s * x + k * z];
}
const LANE = 0.6;
const ENTRY = (i) => (i === 7 ? [-1.2, 2.2, LANE] : i === 0 ? [0, 1.6, LANE] : [-2.2, 1.1, LANE]);
const MID = (i) => (i === 7 ? [-0.3, 1.9, LANE] : [0, 0.7, LANE]);
const EXIT = (i) => (i === 7 ? [0, 0.15, LANE] : [2.2, 0.35, LANE]);
const bezier = (a, b, c, t) =>
  a.map((v, n) => (1 - t) ** 2 * v + 2 * (1 - t) * t * b[n] + t * t * c[n]);
// deck-local -> cylindrical, so travel between decks curves round the column
const cyl = (i, [x, y, z]) => {
  const st = STATION_LAYOUT[i],
    radial = DECK_RADIUS + z;
  return { a: st.a + Math.atan2(x, radial) / RAD, r: Math.hypot(x, radial), y: st.y + y };
};
export function marbleAt(s) {
  const g = segmentAt(s);
  if (g.type === 'station') {
    let t = g.p;
    if (g.i === 0) t = ease(clamp((g.p - 0.8) / 0.2)); // waits in the funnel
    if (g.i === 7) t = ease(clamp(g.p / 0.3)); // splash by 30%
    return toWorld(g.i, bezier(ENTRY(g.i), MID(g.i), EXIT(g.i), t));
  }
  const a = cyl(g.i, EXIT(g.i)),
    b = cyl(g.i + 1, ENTRY(g.i + 1)),
    t = g.q;
  return polar(lerp(a.a, b.a, t), lerp(a.r, b.r, t), lerp(a.y, b.y, t));
}
const DRIFT = 4; // degrees of slow orbit while a station plays
const at = (i, a, portrait) => ({
  a,
  r: portrait ? 15 : 13,
  y: STATION_LAYOUT[i].y + 2.6,
  tr: DECK_RADIUS,
  ty: STATION_LAYOUT[i].y + 0.9,
  fov: portrait ? 46 : 34,
});
export function cameraAt(s, portrait = false) {
  const g = segmentAt(s);
  let v;
  if (g.type === 'station') {
    const a0 = STATION_LAYOUT[g.i].a;
    const a = g.i === 0 ? a0 + DRIFT * ease(g.p) : a0 - DRIFT + 2 * DRIFT * ease(g.p);
    v = at(g.i, a, portrait);
    if (g.i === 7) {
      // finale: pull back to the whole tower
      const t = ease(clamp((g.p - 0.5) / 0.5));
      v = {
        a: lerp(v.a, v.a + 30, t),
        r: lerp(v.r, portrait ? 42 : 56, t),
        y: lerp(v.y, 18, t),
        tr: lerp(v.tr, 0, t),
        ty: lerp(v.ty, 15, t),
        fov: v.fov,
      };
    }
  } else {
    const i = g.i,
      from = at(i, STATION_LAYOUT[i].a + DRIFT, portrait),
      to = at(i + 1, STATION_LAYOUT[i + 1].a - DRIFT, portrait);
    const t = ease(g.q);
    v = Object.fromEntries(Object.keys(from).map((k) => [k, lerp(from[k], to[k], t)]));
  }
  return { position: polar(v.a, v.r, v.y), target: polar(v.a, v.tr, v.ty), fov: v.fov };
}
// Fraud sorter: every marble has a fixed release time, so counters rewind with the scroll
const seeded = (n) => () => (n = (n * 48271) % 2147483647) / 2147483647;
export const FRAUD_MARBLES = (() => {
  const list = [
    ...Array(FRAUD.caught).fill('caught'),
    ...Array(FRAUD.falseAlarms).fill('falseAlarm'),
    ...Array(FRAUD.missed).fill('missed'),
    ...Array(FRAUD.whiteSample).fill('cleared'),
  ];
  const rnd = seeded(7);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.map((kind, i) => ({
    kind,
    start: 0.1 + (0.7 * i) / (list.length - 1),
    travel: 0.15,
  }));
})();
export function fraudState(p) {
  const n = { caught: 0, falseAlarm: 0, missed: 0, cleared: 0 };
  for (const m of FRAUD_MARBLES) if (p >= m.start + m.travel - 1e-9) n[m.kind]++;
  return n;
}
// Diabetes gate: straight-line interpolation between measured points only
export function gateAt(t) {
  t = clamp(t, GATE[0][0], GATE[GATE.length - 1][0]);
  const j = Math.max(
    1,
    GATE.findIndex((row) => row[0] >= t),
  );
  const [a, b] = [GATE[j - 1], GATE[j]],
    k = (t - a[0]) / (b[0] - a[0]);
  return { threshold: t, precision: lerp(a[1], b[1], k), recall: lerp(a[2], b[2], k) };
}
