"use client";
import { useState } from "react";
import type { GameState } from "@/lib/game.ts";
import { api } from "@/lib/client.ts";
import { PenguinIcon } from "./Penguin.tsx";
import { Sheet } from "./Sheet.tsx";
import { pts, SESSION } from "./words.ts";

export function StandingsSheet({ state, online, changed, close, leave }: { state: GameState; online: string[]; changed: () => Promise<void>; close: () => void; leave: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { league, round } = state;
  const next = round?.sessions.find((s) => s.status === "open");
  const link = `${location.origin}/?join=${league.code}`;
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Weltmeister", text: `Join ${league.name}`, url: link });
      else { await navigator.clipboard.writeText(link); setNote("Invite link copied."); }
    } catch (e) { if ((e as Error).name !== "AbortError") setNote(`Copy this link: ${link}`); }
  };
  const run = async () => {
    setBusy(true); setNote("");
    try { await api("", { action: "advance", league: league.id, round: round!.round, session: next!.kind }); await changed(); setNote(`${SESSION[next!.kind]} is done and bets are paid.`); }
    catch (e) { setNote((e as Error).message); }
    setBusy(false);
  };
  return (
    <Sheet title="Standings" close={close}>
      <p className="where"><strong>{league.name}</strong>, {league.season}{league.replay ? " replay" : " season"}. {round ? "Richest at the end wins." : league.replay ? `${state.members[0].name} is the champion.` : "Waiting for the calendar."}</p>
      <ol className="ranks">
        {state.members.map((m, i) => (
          <li key={m.id} className={m.id === state.me ? "mine" : ""}><span className="sign">{i + 1}</span><PenguinIcon team={m.team} size={44} />
            <span><b>{m.name}</b><small>{online.includes(m.id) ? "Here now" : "Away"}{m.inPlay ? `, ${pts(m.inPlay)} in play` : ""}{next && m.hasBet.includes(next.kind) ? ", bet is in" : ""}</small></span>
            <strong>{m.balance.toLocaleString("en")}</strong></li>
        ))}
      </ol>
      <button className="btn" onClick={share}>Invite a friend</button>
      <p className="ret">Invite code <b>{league.code}</b></p>
      {note && <p role="status" className="good">{note}</p>}
      {league.replay && league.owner && next && (
        <section className="run"><h3>Run the next session</h3><p>Closes betting on {round!.place} {SESSION[next.kind].toLowerCase()} and pays out using the real {league.season} result.</p>
          <button className="btn alt" disabled={busy} onClick={run}>{busy ? "Running…" : `Run ${SESSION[next.kind].toLowerCase()}`}</button></section>
      )}
      <button className="quiet" onClick={leave}>Switch league</button>
    </Sheet>
  );
}
