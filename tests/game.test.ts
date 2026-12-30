import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { localDb } from "../lib/db.ts";
import { act, getState, ALLOWANCE, START } from "../lib/game.ts";
import { PAST } from "../lib/seasons.ts";

const db = await localDb();
const [ann, bob, eve] = [randomUUID(), randomUUID(), randomUUID()];
for (const id of [ann, bob, eve]) await db.q("insert into players (id) values ($1)", [id]);
const { league } = await act(db, ann, { action: "create", league: "Test", name: "Ann", team: "ferrari" });
const code = (await getState(db, ann, league)).league.code;
await act(db, bob, { action: "join", code: code.toLowerCase(), name: "Bob", team: "haas" });
const bal = async (p: string) => (await getState(db, p, league)).members.find((m) => m.id === p)!.balance;
const sums = async () => {
  for (const r of await db.q("select m.balance, (select sum(amount)::int from ledger l where l.player_id=m.player_id and l.league_id=m.league_id) as s from members m")) assert.equal(r.balance, r.s);
};

test("joining", async () => {
  assert.equal(await bal(ann), START);
  await act(db, bob, { action: "join", code, name: "Bob", team: "haas" }); // twice is harmless
  assert.equal(await bal(bob), START);
  await assert.rejects(act(db, eve, { action: "join", code, name: "BOB", team: "haas" }), /already has that name/);
  await assert.rejects(getState(db, eve, league), /not in this league/);
});

const real = PAST[1].rounds[0];
const q1 = real.results.quali![0], r1 = real.results.race![0], r2 = real.results.race![1];

test("bets are hidden until the session runs, then paid once", async () => {
  await act(db, ann, { action: "bet", league, round: 1, session: "quali", legs: [{ d: q1.d, pos: 1 }], stake: 100 });
  await act(db, bob, { action: "bet", league, round: 1, session: "quali", legs: [{ d: q1.d, pos: 2 }], stake: 50 });
  const seen = await getState(db, bob, league);
  assert.equal(seen.bets.length, 1);
  assert.deepEqual(seen.members.find((m) => m.id === ann)!.hasBet, ["quali"]);
  assert.ok(!JSON.stringify(seen.bets).includes(ann));
  await assert.rejects(act(db, bob, { action: "advance", league, round: 1, session: "quali" }), /owner/);
  const both = await Promise.allSettled([1, 2].map(() => act(db, ann, { action: "advance", league, round: 1, session: "quali" })));
  assert.deepEqual(both.map((b) => b.status).sort(), ["fulfilled", "rejected"]);
  const after = await getState(db, bob, league);
  const won = after.bets.find((b) => b.player === ann)!;
  assert.equal(won.status, "won");
  assert.equal(await bal(ann), START - 100 + Math.floor(100 * won.multiplier));
  assert.equal(await bal(bob), START - 50);
  await assert.rejects(act(db, bob, { action: "bet", league, round: 1, session: "quali", legs: [{ d: q1.d, pos: 1 }], stake: 50 }), /closed/);
  await sums();
});

test("a parlay pays all or nothing, singles pay separately, and round 2 brings the allowance", async () => {
  const before = await bal(bob);
  const legs = [{ d: r1.d, pos: 1 }, { d: r2.d, pos: 2 }];
  await act(db, bob, { action: "bet", league, round: 1, session: "race", legs, stake: 20, parlay: true });
  await act(db, bob, { action: "bet", league, round: 1, session: "race", legs: [legs[0], { d: r2.d, pos: 3 }], stake: 20 });
  assert.equal(await bal(bob), before - 60);
  await act(db, ann, { action: "advance", league, round: 1, session: "race" });
  const s = await getState(db, bob, league);
  assert.equal(s.round!.round, 2);
  assert.deepEqual(s.bets.filter((b) => b.session === "race" && b.player === bob).map((b) => b.status).sort(), ["lost", "won", "won"]);
  const paid = s.bets.filter((b) => b.session === "race").reduce((a, b) => a + b.paid, 0);
  assert.equal(await bal(bob), before - 60 + paid + ALLOWANCE);
  await sums();
});

test("bad bets are refused", async () => {
  const bet = (x: object) => act(db, bob, { action: "bet", league, round: 2, session: "race", legs: [{ d: "albon", pos: 9 }], stake: 10, ...x });
  await assert.rejects(bet({ stake: -5 })); await assert.rejects(bet({ stake: 10.5 })); await assert.rejects(bet({ stake: 1e8 }), /not enough/);
  await assert.rejects(bet({ legs: [{ d: "nobody", pos: 1 }] })); await assert.rejects(bet({ legs: [{ d: "albon", pos: 40 }] }));
  await assert.rejects(bet({ parlay: true, legs: [{ d: "albon", pos: 9 }, { d: "albon", pos: 8 }] }), /different driver/);
  await assert.rejects(act(db, eve, { action: "bet", league, round: 2, session: "race", legs: [{ d: "albon", pos: 9 }], stake: 10 }), /not in this league/);
});

test("two simultaneous bets cannot overspend", async () => {
  const all = await bal(ann);
  const r = await Promise.allSettled([1, 2].map(() => act(db, ann, { action: "bet", league, round: 2, session: "race", legs: [{ d: "albon", pos: 9 }], stake: all })));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await bal(ann), 0);
});

test("blackjack keeps the ledger straight over many hands", async () => {
  for (let i = 0; i < 60 && (await bal(bob)) >= 20; i++) {
    let { hand } = await act(db, bob, { action: "deal", league, stake: 10 });
    if (hand.phase === "playing") {
      assert.equal(hand.dealer.length, 1);
      await assert.rejects(act(db, bob, { action: "deal", league, stake: 10 }), /Finish the hand/);
      ({ hand } = await act(db, bob, { action: i % 3 ? "stand" : "double", league }));
    }
    assert.equal(hand.phase, "done");
  }
  await sums();
});

test("a live league locks at the start, settles a day later, and refunds cancellations", async () => {
  const live = structuredClone(PAST[1]); live.season = 2027;
  live.rounds = live.rounds.slice(0, 3);
  const put = (now: number) => db.q("insert into season_cache values (2027,$1,$2) on conflict (season) do update set data=excluded.data, fetched_at=excluded.fetched_at", [JSON.stringify(live), new Date(now)]);
  const results = live.rounds.map((r) => r.results); live.rounds.forEach((r) => (r.results = {}));
  const race = Date.parse(live.rounds[0].start.race!), H = 3600_000;
  let now = race - H; await put(now);
  const { league: id } = await act(db, eve, { action: "create", league: "Live", name: "Eve", team: "audi", replay: false }, now);
  const w = results[0].race![0].d;
  const bet = (t: number, round = 1) => act(db, eve, { action: "bet", league: id, round, session: "race", legs: [{ d: w, pos: 1 }], stake: 100 }, t);
  await bet(now);
  await assert.rejects(bet(race), /closed/);
  live.rounds[0].results = results[0]; now = race + 3 * H; await put(now);
  assert.equal((await getState(db, eve, id, now)).bets[0].status, "open");
  now = race + 27 * H; await put(now);
  const s = await getState(db, eve, id, now);
  assert.equal(s.bets[0].status, "won"); assert.equal(s.round!.round, 2);
  const b2 = s.members[0].balance; await bet(now, 2);
  now = Date.parse(live.rounds[1].start.race!) + 8 * 24 * H; await put(now);
  const s2 = await getState(db, eve, id, now);
  assert.equal(s2.bets[0].status, "void"); assert.equal(s2.members[0].balance, b2 + ALLOWANCE);
  await sums();
});
