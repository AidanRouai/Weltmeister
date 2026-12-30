/** The lobby map, in world pixels. Everything visual and walkable reads from here. */
export const WORLD = { w: 640, h: 1180 };
export const CELL = 20;
export type Pt = { x: number; y: number };
export type Rect = Pt & { w: number; h: number };
export const SPOTS = {
  bets: { x: 40, y: 500, w: 160, h: 130, door: { x: 120, y: 662 } },
  casino: { x: 330, y: 600, w: 170, h: 150, door: { x: 415, y: 782 } },
  podium: { x: 50, y: 880, w: 190, h: 110, door: { x: 145, y: 1022 } },
} as const;
export type Spot = keyof typeof SPOTS;
export const FIRE: Pt = { x: 312, y: 880 };
const BLOCKED: Rect[] = [
  { x: 0, y: 0, w: 640, h: 494 }, // harbour and the start straight
  { x: 535, y: 0, w: 105, h: 1180 }, // the track turning down the right side
  ...Object.values(SPOTS).map(({ x, y, w, h }) => ({ x: x - 8, y: y + 20, w: w + 16, h: h - 6 })),
  { x: FIRE.x - 30, y: FIRE.y - 20, w: 60, h: 40 },
  { x: 440, y: 960, w: 70, h: 50 }, // fir trees
  { x: 0, y: 1160, w: 640, h: 20 },
];
const COLS = WORLD.w / CELL, ROWS = WORLD.h / CELL;
const free = Array.from({ length: COLS * ROWS }, (_, i) => {
  const x = (i % COLS + 0.5) * CELL, y = (Math.floor(i / COLS) + 0.5) * CELL;
  return x > 20 && !BLOCKED.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
});
const at = (p: Pt) => Math.min(ROWS - 1, Math.max(0, Math.floor(p.y / CELL))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL)));
const mid = (i: number): Pt => ({ x: (i % COLS + 0.5) * CELL, y: (Math.floor(i / COLS) + 0.5) * CELL });
const gap = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const canStand = (p: Pt) => free[at(p)];

export function nearestFree(p: Pt): Pt {
  if (canStand(p)) return p;
  let best = -1, d = Infinity;
  free.forEach((ok, i) => { const g = ok ? gap(mid(i), p) : Infinity; if (g < d) { d = g; best = i; } });
  return mid(best);
}
function clear(a: Pt, b: Pt) {
  const n = Math.ceil(gap(a, b) / 4);
  for (let i = 0; i <= n; i++) if (!canStand({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
  return true;
}

/** Shortest route around buildings, with the corners straightened out. */
export function route(from: Pt, to: Pt): Pt[] {
  const start = nearestFree(from), end = nearestFree(to);
  if (gap(start, end) < 1) return [end];
  if (clear(start, end)) return [end];
  const s = at(start), e = at(end);
  const cost = new Map([[s, 0]]), prev = new Map<number, number>(), open = new Set([s]);
  while (open.size) {
    let c = -1, f = Infinity;
    for (const i of open) { const v = cost.get(i)! + gap(mid(i), mid(e)); if (v < f) { f = v; c = i; } }
    if (c === e) break;
    open.delete(c);
    const cx = c % COLS, cy = Math.floor(c / COLS);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy, n = y * COLS + x;
      if ((!dx && !dy) || x < 0 || y < 0 || x >= COLS || y >= ROWS || !free[n]) continue;
      if (dx && dy && (!free[cy * COLS + x] || !free[y * COLS + cx])) continue;
      const g = cost.get(c)! + Math.hypot(dx, dy) * CELL;
      if (g < (cost.get(n) ?? Infinity)) { cost.set(n, g); prev.set(n, c); open.add(n); }
    }
  }
  if (!prev.has(e)) return [start];
  const cells = [end];
  for (let c = prev.get(e)!; c !== s; c = prev.get(c)!) cells.unshift(mid(c));
  const out: Pt[] = [];
  let here = start;
  for (let i = 0; i < cells.length; i++) {
    if (i === cells.length - 1 || !clear(here, cells[i + 1])) { out.push(cells[i]); here = cells[i]; }
  }
  return out;
}

export const SPEED = 170;
/** Where a penguin is after `ms` of walking, so everyone computes the same position. */
export function along(from: Pt, path: Pt[], ms: number): Pt & { done: boolean; dx: number } {
  let left = (ms / 1000) * SPEED, a = from;
  for (const b of path) {
    const d = gap(a, b);
    if (left < d) return { x: a.x + ((b.x - a.x) * left) / d, y: a.y + ((b.y - a.y) * left) / d, done: false, dx: b.x - a.x };
    left -= d; a = b;
  }
  return { ...a, done: true, dx: 0 };
}
