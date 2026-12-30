import { randomBytes, randomInt } from "node:crypto";
import { deal, play, shuffle, view, type Hand } from "./blackjack.ts";
import type { Db, Query, Row } from "./db.ts";
import { payout, predict, settleBet, type Line } from "./odds.ts";
import { loadSeason, PAST, REPLAY_SEASON } from "./seasons.ts";
import { isTeam } from "./teams.ts";
import { KINDS, type Kind, type Leg, type Result, type Round, type Season } from "./types.ts";

export const START = 1000;
export const ALLOWANCE = 250;
export const MIN_STAKE = 10;
const HOUR = 3600_000;
/** Bets settle a day after the session, once most stewards' penalties are in. */
const SETTLE_AFTER = 26 * HOUR;
/** A session with no result after a week was cancelled, so its bets are refunded. */
const REFUND_AFTER = 7 * 24 * HOUR;

export class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const text = (v: unknown, label: string, max: number) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (!s || s.length > max) throw new GameError(`${label} must be 1 to ${max} characters.`);
  return s;
};
const stakeOf = (v: unknown) => {
  if (!Number.isSafeInteger(v) || (v as number) < MIN_STAKE || (v as number) > 1e9) throw new GameError(`Stake at least ${MIN_STAKE} points, in whole points.`);
  return v as number;
};

/** The only way a balance changes. Repeating a ref does nothing, so nothing is paid twice. */
async function post(q: Query, league: string, player: string, ref: string, amount: number) {
  const added = await q(
    "insert into ledger (league_id, player_id, ref, amount) values ($1,$2,$3,$4) on conflict do nothing returning id",
    [league, player, ref, amount],
  );
  if (added.length && amount) await q("update members set balance = balance + $3 where league_id = $1 and player_id = $2", [league, player, amount]);
}

async function lockMember(q: Query, league: unknown, player: string) {
  const [m] = typeof league === "string" && uuid.test(league)
    ? await q("select * from members where league_id = $1 and player_id = $2 for update", [league, player]) : [];
  if (!m) throw new GameError("You are not in this league.", 403);
  return m;
}
const spend = (m: Row, amount: number) => {
  if (m.balance < amount) throw new GameError(`You have ${m.balance.toLocaleString("en")} points, which is not enough for that.`);
};

/* ---------- the race weekend ---------- */

type Stage = { round: Round | null; kinds: Kind[]; done: Set<string>; status: (k: Kind) => "open" | "locked" | "settled" };

const inOrder = (r: Round) => KINDS.filter((k) => r.start[k]).sort((a, b) => Date.parse(r.start[a]!) - Date.parse(r.start[b]!));

function stage(league: Row, season: Season, done: Set<string>, now: number): Stage {
  const round = league.replay
    ? season.rounds.find((r) => r.round === league.replay_round) ?? null
    : season.rounds.find((r) => r.start.race && Date.parse(r.start.race) + SETTLE_AFTER > now) ?? null;
  return {
    round, done, kinds: round ? inOrder(round) : [],
    status: (k) => done.has(`${round!.round}:${k}`) ? "settled"
      : !league.replay && Date.parse(round!.start[k]!) <= now ? "locked" : "open",
  };
}

function entrants(season: Season, round: Round, kind: Kind, replay: boolean) {
  const rows = replay ? round.results[kind]
    : round.results.quali?.length ? round.results.quali
    : [...PAST.filter((s) => s.season < season.season), season].flatMap((s) => s.rounds).filter((r) => r.results.race?.length).at(-1)?.results.race;
  return [...(rows ?? [])].map(({ d, team }) => ({ d, team })).sort((a, b) => a.d.localeCompare(b.d));
}

const lineCache = new Map<string, Line[]>();
function lines(season: Season, round: Round, kind: Kind, replay: boolean) {
  const field = entrants(season, round, kind, replay);
  const known = season.rounds.filter((r) => r.round < round.round).flatMap((r) => KINDS.map((k) => r.results[k]?.length ?? 0)).join();
  const key = [season.season, round.round, kind, field.map((f) => f.d).join(), known].join("|");
  if (!lineCache.has(key)) {
    if (lineCache.size > 60) lineCache.clear();
    lineCache.set(key, predict([...PAST.filter((s) => s.season !== season.season), season], season.season, round.round, kind, field));
  }
  return lineCache.get(key)!;
}

async function settle(q: Query, league: Row, round: number, kind: Kind, results: Result[] | null) {
  const claimed = await q("insert into sessions_done (league_id, round, session) values ($1,$2,$3) on conflict do nothing returning round", [league.id, round, kind]);
  if (!claimed.length) return;
  const open = await q(
    "select * from bets where league_id=$1 and round=$2 and session=$3 and status='open' order by player_id, id for update", [league.id, round, kind],
  );
  for (const b of open) {
    const r = results ? settleBet(b.legs, b.stake, kind, results) : { status: "void", pays: b.stake };
    await q("update bets set status=$2, paid=$3, settled_at=now() where id=$1", [b.id, r.status, r.pays]);
    if (r.pays) await post(q, league.id, b.player_id, `bet:${b.id}:paid`, r.pays);
  }
}

/** Settle anything due and hand out allowances. Safe to run on every request. */
async function catchUp(db: Db, league: Row, season: Season, now: number) {
  if (!league.replay) {
    const done = new Set((await db.q("select round, session from sessions_done where league_id=$1", [league.id])).map((r) => `${r.round}:${r.session}`));
    for (const r of season.rounds) for (const k of inOrder(r)) {
      const since = now - Date.parse(r.start[k]!);
      if (since < SETTLE_AFTER || done.has(`${r.round}:${k}`)) continue;
      const res = r.results[k];
      if (res?.length || since > REFUND_AFTER) await db.tx((q) => settle(q, league, r.round, k, res?.length ? res : null));
    }
  }
  const current = stage(league, season, new Set(), now).round?.round ?? season.rounds.length;
  await db.tx((q) => grant(q, league.id, current));
}

/** Rounds 2 onwards each bring an allowance. Late joiners get the ones they missed. */
async function grant(q: Query, league: string, current: number) {
  const due = await q(
    `select m.player_id, r.n from members m cross join generate_series(2, $2::int) r(n)
     where m.league_id = $1 and not exists (select 1 from ledger l
       where l.league_id = m.league_id and l.player_id = m.player_id and l.ref = 'allowance:' || r.n)
     order by m.player_id, r.n`, [league, current],
  );
  for (const d of due) await post(q, league, d.player_id, `allowance:${d.n}`, ALLOWANCE);
}

/* ---------- reads ---------- */

export async function myLeagues(db: Db, player: string) {
  return db.q(
    `select l.id, l.name, l.season, l.replay from leagues l join members m on m.league_id = l.id
     where m.player_id = $1 order by m.joined_at desc`, [player]);
}

export async function getState(db: Db, player: string, leagueId: unknown, now = Date.now()) {
  if (typeof leagueId !== "string" || !uuid.test(leagueId)) throw new GameError("League not found.", 404);
  const [league] = await db.q(
    "select l.* from leagues l join members m on m.league_id = l.id where l.id = $1 and m.player_id = $2", [leagueId, player]);
  if (!league) throw new GameError("You are not in this league.", 403);
  const season = await loadSeason(db, league.season, now);
  await catchUp(db, league, season, now);

  const done = new Set((await db.q("select round, session from sessions_done where league_id=$1", [league.id])).map((r) => `${r.round}:${r.session}`));
  const st = stage(league, season, done, now);
  const [members, bets, [hand]] = await Promise.all([
    db.q("select player_id as id, name, team, balance from members where league_id=$1 order by balance desc, name", [league.id]),
    db.q("select * from bets where league_id=$1 order by placed_at desc limit 400", [league.id]),
    db.q("select state from hands where league_id=$1 and player_id=$2", [league.id, player]),
  ]);
  const locked = (b: Row) => done.has(`${b.round}:${b.session}`) || (!league.replay && Date.parse(season.rounds.find((r) => r.round === b.round)?.start[b.session as Kind] ?? "") <= now);
  const drivers = Object.assign({}, ...PAST.map((s) => s.drivers), season.drivers);
  return {
    now,
    league: { id: league.id as string, code: league.code as string, name: league.name as string, season: league.season as number, replay: league.replay as boolean, owner: league.owner_id === player, rounds: season.rounds.length },
    me: player,
    members: members.map((m) => ({
      id: m.id as string, name: m.name as string, team: m.team as string, balance: m.balance as number,
      inPlay: bets.filter((b) => b.player_id === m.id && b.status === "open").reduce((s, b) => s + b.stake, 0),
      hasBet: st.round ? st.kinds.filter((k) => bets.some((b) => b.player_id === m.id && b.round === st.round!.round && b.session === k)) : [],
    })),
    round: st.round && {
      round: st.round.round, name: st.round.name, place: st.round.place,
      sessions: st.kinds.map((kind) => ({
        kind, start: st.round!.start[kind]!, status: st.status(kind),
        lines: st.status(kind) === "open" ? lines(season, st.round!, kind, league.replay).map((l) => ({
          d: l.d, team: l.team, form: Math.round(l.form * 10) / 10, p: l.p.map((p) => +p.toFixed(5)),
        })) : [],
      })),
    },
    drivers: drivers as Season["drivers"],
    // Other people's picks stay on the server until the session locks.
    bets: bets.filter((b) => b.player_id === player || locked(b)).map((b) => ({
      id: b.id as string, player: b.player_id as string, round: b.round as number, place: season.rounds.find((r) => r.round === b.round)?.place ?? "", session: b.session as Kind,
      legs: (b.legs as Leg[]).map(({ d, pos }) => ({ d, pos })), stake: b.stake as number, multiplier: b.multiplier as number, status: b.status as string, paid: b.paid as number,
    })),
    hand: hand ? view(hand.state as Hand) : null,
  };
}
export type GameState = Awaited<ReturnType<typeof getState>>;

/* ---------- actions ---------- */

async function addMember(q: Query, league: string, player: string, body: Row) {
  const name = text(body.name, "Your name", 16);
  if (!isTeam(body.team)) throw new GameError("Pick a team colour.");
  const [taken] = await q("select 1 from members where league_id=$1 and lower(name)=lower($2) and player_id<>$3", [league, name, player]);
  if (taken) throw new GameError("Someone in this league already has that name.");
  await q("insert into members (league_id, player_id, name, team) values ($1,$2,$3,$4) on conflict do nothing", [league, player, name, body.team]);
  await post(q, league, player, "start", START);
}

export async function act(db: Db, player: string, body: Row, now = Date.now()): Promise<Row> {
  switch (body.action) {
    case "create": {
      const name = text(body.league, "The league name", 30);
      const replay = body.replay !== false;
      const code = randomBytes(5).toString("hex").toUpperCase();
      return db.tx(async (q) => {
        const [l] = await q("insert into leagues (code, name, season, replay, owner_id) values ($1,$2,$3,$4,$5) returning id",
          [code, name, replay ? REPLAY_SEASON : REPLAY_SEASON + 1, replay, player]);
        await addMember(q, l.id, player, body);
        return { league: l.id };
      });
    }
    case "join":
      return db.tx(async (q) => {
        const [l] = await q("select id from leagues where code = $1", [String(body.code ?? "").trim().toUpperCase()]);
        if (!l) throw new GameError("That invite code does not match a league.", 404);
        const [already] = await q("select 1 from members where league_id=$1 and player_id=$2", [l.id, player]);
        if (!already) await addMember(q, l.id, player, body);
        return { league: l.id };
      });
    case "bet": return placeBet(db, player, body, now);
    case "advance": return advance(db, player, body);
    case "deal": case "hit": case "stand": case "double": return blackjack(db, player, body);
    default: throw new GameError("Unknown action.");
  }
}

async function placeBet(db: Db, player: string, body: Row, now: number) {
  const stake = stakeOf(body.stake);
  const kind = body.session as Kind;
  if (!KINDS.includes(kind)) throw new GameError("Pick a session.");
  if (!Array.isArray(body.legs) || body.legs.length < 1 || body.legs.length > 10) throw new GameError("Add between 1 and 10 picks.");
  const legs: Leg[] = body.legs.map((l: Row) => ({ d: String(l?.d), pos: Number(l?.pos) }));
  const parlay = body.parlay === true && legs.length > 1;
  if (new Set(legs.map((l) => `${l.d}:${l.pos}`)).size !== legs.length) throw new GameError("The same pick is in there twice.");
  if (parlay && (new Set(legs.map((l) => l.d)).size !== legs.length || new Set(legs.map((l) => l.pos)).size !== legs.length))
    throw new GameError("A parlay needs a different driver and position for every pick.");

  const [found] = typeof body.league === "string" && uuid.test(body.league) ? await db.q("select * from leagues where id=$1", [body.league]) : [];
  if (!found) throw new GameError("League not found.", 404);
  const season = await loadSeason(db, found.season, now);
  return db.tx(async (q) => {
    // The league lock stops a bet landing while its session is being settled.
    const [league] = await q("select * from leagues where id=$1 for share", [found.id]);
    const m = await lockMember(q, league.id, player);
    const done = new Set((await q("select round, session from sessions_done where league_id=$1", [league.id])).map((r) => `${r.round}:${r.session}`));
    const st = stage(league, season, done, now);
    if (!st.round || st.round.round !== body.round || !st.kinds.includes(kind) || st.status(kind) !== "open")
      throw new GameError("Betting has closed for that session.", 409);
    const field = lines(season, st.round, kind, league.replay);
    const priced = legs.map((l) => {
      const p = field.find((f) => f.d === l.d)?.p[l.pos - 1];
      if (!p) throw new GameError("One of those picks is not available.");
      return { ...l, p };
    });
    const slips = parlay ? [priced] : priced.map((l) => [l]);
    spend(m, stake * slips.length);
    for (const slip of slips) {
      const [b] = await q(
        `insert into bets (league_id, player_id, season, round, session, legs, stake, multiplier) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [league.id, player, league.season, st.round.round, kind, JSON.stringify(slip), stake, payout(slip.map((l) => l.p), kind)]);
      await post(q, league.id, player, `bet:${b.id}:stake`, -stake);
    }
    return { placed: slips.length };
  });
}

/** Replay leagues only: the owner runs the next session using its real result. */
async function advance(db: Db, player: string, body: Row) {
  return db.tx(async (q) => {
    const [league] = typeof body.league === "string" && uuid.test(body.league) ? await q("select * from leagues where id=$1 for update", [body.league]) : [];
    if (!league || league.owner_id !== player) throw new GameError("Only the league owner can run sessions.", 403);
    if (!league.replay) throw new GameError("Live leagues follow the real calendar.");
    const season = PAST.find((s) => s.season === league.season)!;
    const round = season.rounds.find((r) => r.round === league.replay_round);
    if (!round) throw new GameError("The season is over.");
    const done = new Set((await q("select session from sessions_done where league_id=$1 and round=$2", [league.id, round.round])).map((r) => r.session));
    const left = inOrder(round).filter((k) => !done.has(k));
    if (body.session !== left[0] || body.round !== round.round) throw new GameError("That session has already been run.", 409);
    await settle(q, league, round.round, left[0], round.results[left[0]]!);
    if (left.length === 1) {
      await q("update leagues set replay_round = replay_round + 1 where id=$1", [league.id]);
      await grant(q, league.id, Math.min(round.round + 1, season.rounds.length));
    }
    return { ran: left[0] };
  });
}

async function blackjack(db: Db, player: string, body: Row) {
  return db.tx(async (q) => {
    const m = await lockMember(q, body.league, player);
    const [row] = await q("select * from hands where league_id=$1 and player_id=$2", [m.league_id, player]);
    let hand = row?.state as Hand | undefined;
    let id = row?.id as string;
    if (body.action === "deal") {
      if (hand?.phase === "playing") throw new GameError("Finish the hand on the table first.", 409);
      const stake = stakeOf(body.stake);
      spend(m, stake);
      hand = deal(shuffle((n) => randomInt(n)), stake);
      if (row) await q("delete from hands where id=$1", [row.id]);
      [{ id }] = await q("insert into hands (league_id, player_id, state) values ($1,$2,$3) returning id", [m.league_id, player, JSON.stringify(hand)]);
      await post(q, m.league_id, player, `hand:${id}:stake`, -stake);
    } else {
      if (hand?.phase !== "playing") throw new GameError("Deal a new hand first.", 409);
      if (body.action === "double") {
        if (hand.player.length !== 2) throw new GameError("You can only double on your first two cards.");
        spend(m, hand.stake);
        await post(q, m.league_id, player, `hand:${id}:double`, -hand.stake);
      }
      hand = play(hand, body.action);
      await q("update hands set state=$2, updated_at=now() where id=$1", [id, JSON.stringify(hand)]);
    }
    if (hand.phase === "done" && hand.pays) await post(q, m.league_id, player, `hand:${id}:paid`, hand.pays);
    const [{ balance }] = await q("select balance from members where league_id=$1 and player_id=$2", [m.league_id, player]);
    return { hand: view(hand), balance };
  });
}
