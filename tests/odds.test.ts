import assert from "node:assert/strict";
import test from "node:test";
import { payout, predict } from "../lib/odds.ts";
import { PAST } from "../lib/seasons.ts";

const s26 = PAST[1];
const back = s26.rounds.filter((r) => r.round > 1).map((r) => {
  const res = r.results.race!.filter((x) => x.started);
  return { res, lines: predict(PAST, 2026, r.round, "race", res, undefined, 4000) };
});

test("each driver's chances add up to 1", () => {
  for (const l of back[0].lines) assert.ok(Math.abs(l.p.reduce((a, b) => a + b) - 1) < 1e-9);
});
test("the model beats guessing on 2026 races", () => {
  let model = 0, guess = 0;
  for (const { res, lines } of back) res.forEach((x, i) => { model -= Math.log(lines[i].p[x.pos - 1] ?? 0.002); guess += Math.log(res.length); });
  assert.ok(model < guess * 0.92, `${model} vs ${guess}`);
});
test("stated chances match how often picks came in", (t) => {
  const bins = new Map<number, [number, number, number]>();
  let staked = 0, back1 = 0;
  for (const { res, lines } of back) res.forEach((x, i) => lines[i].p.forEach((p, j) => {
    const k = [0.02, 0.05, 0.1, 0.2, 1].findIndex((e) => p <= e);
    const b = bins.get(k) ?? [0, 0, 0]; const hit = x.pos === j + 1;
    b[0]++; b[1] += p; b[2] += +hit; bins.set(k, b);
    staked++; if (hit) back1 += payout([p], "race");
  }));
  for (const [k, [n, p, h]] of [...bins].sort((a, b) => a[0] - b[0])) t.diagnostic(`bin ${k}: n=${n} predicted ${(100 * p / n).toFixed(1)}% actual ${(100 * h / n).toFixed(1)}%`);
  t.diagnostic(`return per point betting everything: ${(back1 / staked).toFixed(2)}`);
  for (const [n, p, h] of bins.values()) if (n > 200) assert.ok(Math.abs(p - h) / n < 0.05);
});
test("a midfielder to win pays far more than the favourite", () => {
  const l = back.at(-1)!.lines;
  const p = (d: string) => payout([l.find((x) => x.d === d)!.p[0]], "race");
  assert.ok(p("albon") > 4 * p("antonelli"));
});
