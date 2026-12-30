"use client";
import { useState } from "react";
import { total, type HandView } from "@/lib/blackjack.ts";
import type { GameState } from "@/lib/game.ts";
import { api } from "@/lib/client.ts";
import { Sheet, Stake } from "./Sheet.tsx";
import { pts } from "./words.ts";

const RANK = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUIT = [
  ["spades", "M12 2Q22 11 22 16A5 5 0 0 1 13.5 18.5L15 23H9L10.5 18.5A5 5 0 0 1 2 16Q2 11 12 2Z"], ["hearts", "M12 22Q1 13 2 7A5.5 5.5 0 0 1 12 6A5.5 5.5 0 0 1 22 7Q23 13 12 22Z"],
  ["diamonds", "M12 1L21 12L12 23L3 12Z"], ["clubs", "M12 2A5 5 0 0 1 16 10A5 5 0 1 1 13.5 18L15 23H9L10.5 18A5 5 0 1 1 8 10A5 5 0 0 1 12 2Z"],
];
function Card({ c, i }: { c: number; i: number }) {
  const [suit, d] = SUIT[Math.floor(c / 13)], red = suit === "hearts" || suit === "diamonds";
  return <div className={`card${red ? " red" : ""}`} style={{ animationDelay: `${i * 90}ms` }} role="img" aria-label={`${RANK[c % 13]} of ${suit}`}><span className="sign">{RANK[c % 13]}</span><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="currentColor" /></svg></div>;
}

export function BlackjackSheet({ state, changed, close }: { state: GameState; changed: () => Promise<void>; close: () => void }) {
  const [hand, setHand] = useState<HandView | null>(state.hand);
  const [balance, setBalance] = useState(state.members.find((m) => m.id === state.me)!.balance);
  const [stake, setStake] = useState(state.hand?.phase === "playing" ? state.hand.stake : 50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async (action: string) => {
    setBusy(true); setError("");
    try {
      const r = await api<{ hand: HandView; balance: number }>("", { action, league: state.league.id, stake });
      setHand(r.hand); setBalance(r.balance);
      if (r.hand.phase === "done") void changed();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const playing = hand?.phase === "playing";
  const result = hand && { blackjack: `Blackjack! You win ${pts(hand.pays - hand.stake)}.`, win: `You win ${pts(hand.pays - hand.stake)}.`, push: "A tie. Your stake comes back.", lose: `Dealer wins. You lose ${pts(hand.stake)}.` }[hand.result ?? "push"];
  return (
    <Sheet title="Blackjack" close={close} tone="felt">
      <p className="where">You have <strong>{pts(balance)}</strong>{playing && <>, with <strong>{pts(hand.stake)}</strong> on this hand</>}</p>
      {hand ? <div className="table">
        <h3>Dealer {hand.hidden ? "shows" : "has"} {total(hand.dealer)}</h3>
        <div className="cards">{hand.dealer.map((c, i) => <Card key={c} c={c} i={i} />)}{hand.hidden && <div className="card back" role="img" aria-label="Face-down card" />}</div>
        <h3>You have {total(hand.player)}</h3>
        <div className="cards">{hand.player.map((c, i) => <Card key={c} c={c} i={i} />)}</div>
        <p className={`result ${hand.result ?? ""}`} role="status">{playing ? "Hit or stand?" : result}</p>
      </div> : <p className="empty">Get closer to 21 than the dealer without going over. The dealer stands on 17. Blackjack pays 3 to 2.</p>}
      {error && <p className="bad" role="alert">{error}</p>}
      {playing ? <div className="moves"><button className="btn" disabled={busy} onClick={() => go("hit")}>Hit</button><button className="btn" disabled={busy} onClick={() => go("stand")}>Stand</button>{hand.canDouble && <button className="btn alt" disabled={busy || balance < hand.stake} onClick={() => go("double")}>Double</button>}</div>
        : <div className="slip"><Stake value={stake} set={setStake} max={balance} /><button className="btn" disabled={busy || stake < 10 || stake > balance} onClick={() => go("deal")}>{balance < 10 ? "Not enough points to play" : stake > balance ? `You only have ${pts(balance)}` : `Deal for ${pts(stake)}`}</button></div>}
    </Sheet>
  );
}
