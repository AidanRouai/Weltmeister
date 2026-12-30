import assert from "node:assert/strict";
import test from "node:test";
import { deal, play, total, view, shuffle } from "../lib/blackjack.ts";
import { payout, settleBet } from "../lib/odds.ts";
import { canStand, route, along, SPOTS, WORLD } from "../lib/walk.ts";

const res = [
  { d: "a", pos: 1, team: "x", started: true, finished: true },
  { d: "b", pos: 2, team: "x", started: true, finished: false },
  { d: "c", pos: 3, team: "x", started: false, finished: false },
];
test("singles, parlays, retirements and non-starters settle", () => {
  const a = { d: "a", pos: 1, p: 0.25 }, b = { d: "b", pos: 2, p: 0.1 }, c = { d: "c", pos: 3, p: 0.1 };
  assert.deepEqual(settleBet([a], 100, "race", res), { status: "won", pays: 400 });
  assert.deepEqual(settleBet([a, b], 10, "race", res), { status: "won", pays: 400 }); // retired but classified P2
  assert.deepEqual(settleBet([a, { ...b, pos: 3 }], 10, "race", res), { status: "lost", pays: 0 });
  assert.deepEqual(settleBet([a, c], 100, "race", res), { status: "won", pays: 400 }); // c drops out
  assert.deepEqual(settleBet([c], 100, "race", res), { status: "void", pays: 100 });
});
test("caps hold, and quali and sprint pay less than the race", () => {
  assert.equal(payout([0.001], "race"), 50);
  assert.equal(payout([0.01, 0.01, 0.01], "race"), 500);
  assert.equal(payout([0.25], "race"), 4);
  assert.equal(payout([0.25], "sprint"), 3.25);
  assert.equal(payout([0.25], "quali"), 2.8);
});
test("blackjack scoring and hidden information", () => {
  assert.equal(total([0, 12]), 21); assert.equal(total([0, 0, 8]), 21); assert.equal(total([12, 11, 5]), 26);
  // popped from the end: player A,K / dealer 9,7
  const natural = deal([6, 8, 12, 0], 100);
  assert.equal(natural.result, "blackjack"); assert.equal(natural.pays, 250);
  const h = deal([20, 21, 3, 6, 8, 9, 8], 50); // player 9,10 / dealer 9,7
  assert.equal(h.phase, "playing");
  const v = view(h);
  assert.equal(v.dealer.length, 1); assert.ok(!("deck" in v));
  const s = play(h, "stand");
  assert.equal(total(s.dealer), 20); assert.equal(s.result, "lose");
  assert.equal(play(h, "double").stake, 100);
  assert.equal(new Set(shuffle((n) => Math.floor(Math.random() * n))).size, 52);
});
test("every door is reachable and routes never cross a blocked spot", () => {
  const spots = Object.values(SPOTS).map((s) => s.door);
  for (const a of [...spots, { x: 300, y: 1100 }]) for (const b of spots) {
    assert.ok(canStand(b));
    const path = route(a, b);
    assert.deepEqual(path.at(-1), b);
    for (let ms = 0; ms < 12000; ms += 25) assert.ok(canStand(along(a, path, ms)));
  }
  assert.ok(canStand(route({ x: 300, y: 800 }, { x: WORLD.w, y: 0 }).at(-1)!)); // tapping the track stops at the barrier
});
