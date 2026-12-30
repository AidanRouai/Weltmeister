"use client";
import { useState } from "react";
import type { GameState } from "@/lib/game.ts";
import { api } from "@/lib/client.ts";
import { payout } from "@/lib/odds.ts";
import { teamOf } from "@/lib/teams.ts";
import type { Kind, Leg } from "@/lib/types.ts";
import { Sheet, Stake } from "./Sheet.tsx";
import { pts, SESSION, times } from "./words.ts";

const STATUS: Record<string, string> = { open: "Open", won: "Won", lost: "Lost", void: "Refunded" };

export function BetSheet({ state, changed, close }: { state: GameState; changed: () => Promise<void>; close: () => void }) {
  const sessions = state.round?.sessions ?? [];
  const [tab, setTab] = useState<"new" | "all">("new");
  const [kind, setKind] = useState<Kind>(sessions.find((s) => s.status === "open")?.kind ?? "race");
  const [pos, setPos] = useState(1);
  const [slips, setSlips] = useState<Partial<Record<Kind, Leg[]>>>({});
  const [parlay, setParlay] = useState(false);
  const [stake, setStake] = useState(50);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const session = sessions.find((s) => s.kind === kind);
  const lines = session?.lines ?? [];
  const legs = slips[kind] ?? [];
  const balance = state.members.find((m) => m.id === state.me)!.balance;
  const name = (d: string) => state.drivers[d]?.name ?? d;
  const chance = (l: Leg) => lines.find((x) => x.d === l.d)?.p[l.pos - 1] ?? 1;
  const setLegs = (l: Leg[]) => { setSlips({ ...slips, [kind]: l }); setNote(null); };
  const clash = new Set(legs.map((l) => l.d)).size < legs.length || new Set(legs.map((l) => l.pos)).size < legs.length;
  const combined = parlay && legs.length > 1;
  const cost = combined ? stake : stake * legs.length;
  const returns = combined ? Math.floor(stake * payout(legs.map(chance), kind)) : legs.reduce((s, l) => s + Math.floor(stake * payout([chance(l)], kind)), 0);
  const toggle = (d: string) => {
    if (legs.some((l) => l.d === d && l.pos === pos)) return setLegs(legs.filter((l) => l.d !== d || l.pos !== pos));
    if (legs.length === 10) return setNote({ ok: false, text: "A slip holds 10 picks. Remove one first." });
    setLegs([...legs, { d, pos }]);
  };
  const place = async () => {
    setBusy(true); setNote(null);
    try {
      await api("", { action: "bet", league: state.league.id, round: state.round!.round, session: kind, legs, parlay: combined, stake });
      setLegs([]); setNote({ ok: true, text: `Bet placed for ${pts(cost)}. Friends see your picks when ${SESSION[kind].toLowerCase()} starts.` });
    } catch (e) { setNote({ ok: false, text: (e as Error).message }); }
    await changed(); setBusy(false);
  };

  return (
    <Sheet title="Bets" close={close}>
      <div className="tabs" role="group" aria-label="View"><button aria-pressed={tab === "new"} onClick={() => setTab("new")}>New bet</button><button aria-pressed={tab === "all"} onClick={() => setTab("all")}>All bets</button></div>
      {tab === "all" ? <BetList state={state} name={name} /> : !state.round ? (
        <p className="empty">{state.league.replay ? "The season is over. Check the standings for your champion." : `The ${state.league.season} calendar is not published yet. Betting opens by itself once it is.`}</p>
      ) : <>
        <p className="where"><strong>{state.round.name}</strong>, round {state.round.round} of {state.league.rounds}</p>
        <div className="seg" role="group" aria-label="Session">
          {sessions.map((s) => <button key={s.kind} aria-pressed={s.kind === kind} disabled={s.status !== "open"} onClick={() => { setKind(s.kind); setPos(1); setNote(null); }}>{SESSION[s.kind]}{s.status === "locked" ? " (locked)" : s.status === "settled" ? " (done)" : ""}</button>)}
        </div>
        {session?.status !== "open" ? <p className="empty">{SESSION[kind]} has started, so betting is closed. Results pay out about a day later.</p>
          : !lines.length ? <p className="empty">There is no driver list for this session yet. Check back closer to the weekend.</p> : <>
          <div className="positions" role="group" aria-label="Finishing position">
            {lines.map((_, i) => <button key={i} aria-pressed={pos === i + 1} aria-label={`Position ${i + 1}`} onClick={() => setPos(i + 1)}>{i + 1}{legs.some((l) => l.pos === i + 1) && <i />}</button>)}
          </div>
          <h3>Who finishes P{pos}?</h3>
          <ul className="drivers">
            {[...lines].sort((a, b) => b.p[pos - 1] - a.p[pos - 1]).map((l) => {
              const on = legs.some((x) => x.d === l.d && x.pos === pos), t = teamOf(l.team);
              return (
                <li key={l.d}><button aria-pressed={on} onClick={() => toggle(l.d)}>
                  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 18Q3 4 16 4T28 17V21H16L13 26H6Q3 23 3 18Z" fill={t.body} /><path d="M15 12H28V18H17Q14 18 15 12Z" fill={t.trim} stroke="#fff" strokeWidth="1" /></svg>
                  <span><b>{name(l.d)}</b><small>{t.name}, averages P{l.form.toFixed(1)}</small></span>
                  <strong>{times(payout([l.p[pos - 1]], kind))}</strong>
                </button></li>
              );
            })}
          </ul>
        </>}
        <div className="slip" aria-live="polite">
          {note && <p className={note.ok ? "good" : "bad"}>{note.text}</p>}
          {legs.length > 0 && <>
            <ul>{legs.map((l) => <li key={`${l.d}${l.pos}`}><button onClick={() => setLegs(legs.filter((x) => x !== l))} aria-label={`Remove ${name(l.d)} P${l.pos}`}>P{l.pos} {name(l.d).split(" ").at(-1)}<svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg></button></li>)}</ul>
            {legs.length > 1 && <div className="seg" role="group" aria-label="Bet type"><button aria-pressed={!parlay} onClick={() => setParlay(false)}>{legs.length} singles</button><button aria-pressed={parlay} onClick={() => setParlay(true)}>One parlay</button></div>}
            <Stake value={stake} set={setStake} max={balance} label={legs.length > 1 && !parlay ? "Stake each" : "Stake"} />
            {combined && clash && <p className="bad">A parlay needs a different driver and position for every pick.</p>}
            <button className="btn" disabled={busy || cost > balance || stake < 10 || (combined && clash)} onClick={place}>{busy ? "Placing…" : cost > balance ? `You need ${pts(cost)}` : `Bet ${pts(cost)}`}</button>
            <p className="ret">{combined ? "Every pick must hit. Returns" : legs.length > 1 ? "If every pick hits, returns" : "Returns"} <b>{pts(returns)}</b></p>
          </>}
        </div>
      </>}
    </Sheet>
  );
}

function BetList({ state, name }: { state: GameState; name: (d: string) => string }) {
  if (!state.bets.length) return <p className="empty">No bets to show yet. Friends' picks appear here once their session starts.</p>;
  return (
    <ul className="bets">
      {state.bets.slice(0, 60).map((b) => (
        <li key={b.id} className={b.status}>
          <div><b>{b.player === state.me ? "You" : state.members.find((m) => m.id === b.player)?.name}</b><span className="state">{STATUS[b.status]}</span></div>
          <p>{b.legs.map((l) => `P${l.pos} ${name(l.d)}`).join(" + ")}</p>
          <small>{b.place}, {SESSION[b.session].toLowerCase()}. {pts(b.stake)} at {times(b.multiplier)}{b.status === "won" ? `, paid ${pts(b.paid)}` : ""}</small>
        </li>
      ))}
    </ul>
  );
}
