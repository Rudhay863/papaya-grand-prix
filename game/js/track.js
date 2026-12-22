// Track geometry for Papaya Grand Prix: a closed Catmull-Rom loop sampled once,
// plus a dirt shortcut chord. Everything else asks this module where the road is.

export const WORLD = { w: 2400, h: 1600 };
export const ROAD_HALF = 78;

// Control points run counter-clockwise from the start straight (bottom).
const CONTROL = [
  [430, 1240], [980, 1330], [1480, 1240], [1860, 1330], [2110, 1080],
  [1970, 820], [2160, 560], [1910, 300], [1510, 390], [1260, 185],
  [905, 305], [660, 525], [385, 425], [225, 705], [430, 955],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = 900;
export const centerline = [];
for (let i = 0; i < SAMPLES; i++) {
  const u = (i / SAMPLES) * CONTROL.length;
  const seg = Math.floor(u) % CONTROL.length;
  const t = u - Math.floor(u);
  const at = (k) => CONTROL[(seg + k + CONTROL.length) % CONTROL.length];
  const [x, y] = catmull(at(-1), at(0), at(1), at(2), t);
  centerline.push({ x, y, tx: 0, ty: 0, curve: 0 });
}
for (let i = 0; i < SAMPLES; i++) {
  const a = centerline[(i - 2 + SAMPLES) % SAMPLES];
  const b = centerline[(i + 2) % SAMPLES];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  centerline[i].tx = dx / len; centerline[i].ty = dy / len;
  const c = centerline[(i + 26) % SAMPLES];
  centerline[i].curve = Math.abs(Math.atan2(c.y - centerline[i].y, c.x - centerline[i].x) - Math.atan2(dy, dx));
  if (centerline[i].curve > Math.PI) centerline[i].curve = 2 * Math.PI - centerline[i].curve;
}

export const wrapIndex = (i) => ((Math.round(i) % SAMPLES) + SAMPLES) % SAMPLES;
export function pointAt(index, lateral = 0) {
  const p = centerline[wrapIndex(index)];
  return { x: p.x - p.ty * lateral, y: p.y + p.tx * lateral, tx: p.tx, ty: p.ty, angle: Math.atan2(p.ty, p.tx) };
}

// Dirt shortcut: a chord that cuts the papaya-grove hairpin (slower surface, shorter line).
export const SHORTCUT = { a: { x: 905, y: 305 }, b: { x: 400, y: 430 }, half: 46 };
function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}

// Nearest centerline sample near a hint index (karts only move a few samples per frame).
export function nearestIndex(x, y, hint = 0, window = 90) {
  let best = wrapIndex(hint), bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = wrapIndex(hint + k), p = centerline[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
export function nearestIndexGlobal(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLES; i += 3) {
    const p = centerline[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return nearestIndex(x, y, best, 6);
}

// Surface under a point: 'road' | 'shortcut' | 'grass', with distance to the racing line.
export function surfaceAt(x, y, hint) {
  const idx = hint === undefined ? nearestIndexGlobal(x, y) : nearestIndex(x, y, hint);
  const p = centerline[idx];
  const roadDist = Math.hypot(p.x - x, p.y - y);
  if (roadDist <= ROAD_HALF) return { kind: 'road', index: idx, dist: roadDist };
  if (distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) <= SHORTCUT.half) return { kind: 'shortcut', index: idx, dist: roadDist };
  return { kind: 'grass', index: idx, dist: roadDist };
}

// Item-box rows and boost pads, placed by centerline index so they sit on the road.
export const ITEM_ROWS = [120, 300, 470, 640, 800].map((index) => ({ index, offsets: [-44, 0, 44] }));
export const BOOST_PADS = [205, 545, 735].map((index) => ({ index, lateral: index === 545 ? 30 : -28 }));
export const START_INDEX = 0;
