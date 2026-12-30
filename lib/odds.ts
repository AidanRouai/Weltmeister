import type { Kind, Leg, Result, Season } from "./types.ts";

export const MAX_SINGLE = 50;
export const MAX_PARLAY = 500;
/** Share of the fair profit each session pays. The race is the headline event. */
export const SESSION_RATE: Record<Kind, number> = { race: 1, sprint: 0.75, quali: 0.6 };

export type ModelParams = { halfLife: number; prior: number; noise: number; cross: number; dnf: number; floor: number };
export const MODEL: Record<Kind, ModelParams> = {
  // Fitted against late-2025 and 2026 results (see tests/odds.test.ts).
  race: { halfLife: 4, prior: 1, noise: 2.5, cross: 0.3, dnf: 0.08, floor: 0.04 },
  sprint: { halfLife: 4, prior: 1, noise: 2.5, cross: 0.3, dnf: 0.08, floor: 0.04 },
  quali: { halfLife: 4, prior: 1, noise: 2.5, cross: 0.3, dnf: 0.05, floor: 0.04 },
};

export type Line = { d: string; team: string; form: number; p: number[] };

/** Small seeded generator, so everyone in a league sees the same odds. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Results of one kind from before this round, newest first. */
function history(seasons: Season[], season: number, round: number, kind: Kind): Result[][] {
  return seasons
    .filter((s) => s.season <= season)
    .sort((a, b) => b.season - a.season)
    .flatMap((s) =>
      s.rounds
        .filter((r) => (s.season < season || r.round < round) && r.results[kind]?.length)
        .sort((a, b) => b.round - a.round)
        .map((r) => r.results[kind]!),
    );
}

function average(events: Result[][], d: string, m: ModelParams, field: number) {
  let sum = m.prior * field * 0.7;
  let weight = m.prior;
  events.forEach((rows, age) => {
    const row = rows.find((r) => r.d === d);
    if (!row?.finished) return; // retirements are modelled separately
    const w = 0.5 ** (age / m.halfLife);
    sum += row.pos * w;
    weight += w;
  });
  return sum / weight;
}

/**
 * Estimate every driver's chance of every position: average recent finishes into a
 * form score, then simulate the session many times with random swings and retirements.
 */
export function predict(
  seasons: Season[], season: number, round: number, kind: Kind,
  entrants: { d: string; team: string }[], m = MODEL[kind], runs = 12000,
): Line[] {
  const n = entrants.length;
  const races = history(seasons, season, round, "race").slice(0, 24);
  const qualis = history(seasons, season, round, "quali").slice(0, 24);
  const [main, other] = kind === "quali" ? [qualis, races] : [races, qualis];
  const form = entrants.map(
    (e) => (1 - m.cross) * average(main, e.d, m, n) + m.cross * average(other, e.d, m, n),
  );
  const count = entrants.map(() => new Float64Array(n));
  const rand = rng(season * 1000 + round * 10 + kind.length);
  const order = entrants.map((_, i) => i);
  const score = new Float64Array(n);
  for (let k = 0; k < runs; k++) {
    for (let i = 0; i < n; i++) {
      const gauss = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
      score[i] = form[i] + gauss * m.noise + (rand() < m.dnf ? 100 + rand() * 50 : 0);
    }
    order.sort((a, b) => score[a] - score[b]);
    for (let p = 0; p < n; p++) count[order[p]][p]++;
  }
  return entrants.map((e, i) => ({
    ...e, form: form[i],
    p: Array.from(count[i], (c) => (1 - m.floor) * (c / runs) + m.floor / n),
  }));
}

const cents = (x: number) => Math.floor(x * 100 + 1e-9) / 100;

/** Total returned per point staked, including the stake. */
export function payout(chances: number[], kind: Kind) {
  const cap = chances.length > 1 ? MAX_PARLAY : MAX_SINGLE;
  const fair = chances.reduce((x, p) => x * Math.min(MAX_SINGLE, 1 / p), 1);
  return cents(Math.min(cap, 1 + (fair - 1) * SESSION_RATE[kind]));
}

export type Settled = { status: "won" | "lost" | "void"; pays: number };

/** Legs on drivers who never started drop out; if none are left the stake is refunded. */
export function settleBet(legs: (Leg & { p: number })[], stake: number, kind: Kind, results: Result[]): Settled {
  const live = legs.filter((l) => results.find((r) => r.d === l.d)?.started);
  if (!live.length) return { status: "void", pays: stake };
  if (live.some((l) => results.find((r) => r.d === l.d)!.pos !== l.pos)) return { status: "lost", pays: 0 };
  return { status: "won", pays: Math.floor(stake * payout(live.map((l) => l.p), kind)) };
}
