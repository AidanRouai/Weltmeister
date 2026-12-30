"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameState } from "@/lib/game.ts";
import { api, ApiError } from "@/lib/client.ts";
import { CHAT_MAX, connect, type Emote, type Msg } from "@/lib/live.ts";
import { teamOf } from "@/lib/teams.ts";
import { along, FIRE, nearestFree, route, SPOTS, WORLD, type Pt, type Spot } from "@/lib/walk.ts";
import { BetSheet } from "./BetSheet.tsx";
import { BlackjackSheet } from "./BlackjackSheet.tsx";
import { PenguinArt } from "./Penguin.tsx";
import { Barrier, BetKiosk, Car, Casino, Fire, Podium, Scene, Trees } from "./Scene.tsx";
import { until, SESSION } from "./words.ts";
import { StandingsSheet } from "./StandingsSheet.tsx";

type Actor = { from: Pt; path: Pt[]; t0: number; seen: number; look: number };
const LINES = ["Box, box!", "Simply lovely!", "Leave me alone", "Who has bet?", "No chance", "Trust me"];
const NAPS: Pt[] = [{ x: 240, y: 880 }, { x: 384, y: 880 }, { x: 262, y: 930 }, { x: 362, y: 930 }, { x: 312, y: 950 }, { x: 262, y: 840 }, { x: 362, y: 840 }, { x: 312, y: 1000 }];
const SPOT_NAME: Record<Spot, string> = { bets: "Bets", casino: "Blackjack casino", podium: "Standings" };

export function Lobby({ league, onLeave }: { league: string; onLeave: () => void }) {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Spot | null>(null);
  const [online, setOnline] = useState<string[]>([]);
  const [says, setSays] = useState<Record<string, { text: string; n: number }>>({});
  const [acts, setActs] = useState<Record<string, { emote: Emote; n: number }>>({});
  const [up, setUp] = useState(true);
  const [talk, setTalk] = useState(false);
  const [skew, setSkew] = useState(0);
  const actors = useRef(new Map<string, Actor>());
  const nodes = useRef(new Map<string, HTMLElement>());
  const world = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef<ReturnType<typeof connect> | null>(null);
  const goal = useRef<Spot | null>(null);
  const counter = useRef(0);
  const me = state?.me;

  const refresh = useCallback(async () => {
    try {
      const s = await api<GameState>(`?league=${league}`);
      setState(s); setSkew(s.now - Date.now()); setError("");
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) onLeave();
      setError((e as Error).message);
    }
  }, [league, onLeave]);
  const changed = useCallback(async () => { await refresh(); if (me) live.current?.send({ t: "nudge", id: me }); }, [refresh, me]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 30_000);
    const wake = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", wake); };
  }, [refresh]);

  const say = useCallback((id: string, text: string) => {
    const n = ++counter.current;
    setSays((s) => ({ ...s, [id]: { text, n } }));
    setTimeout(() => setSays((s) => { if (s[id]?.n !== n) return s; const { [id]: _, ...rest } = s; return rest; }), 6000);
  }, []);
  const emote = useCallback((id: string, e: Emote) => {
    const n = ++counter.current;
    setActs((s) => ({ ...s, [id]: { emote: e, n } }));
    setTimeout(() => setActs((s) => { if (s[id]?.n !== n) return s; const { [id]: _, ...rest } = s; return rest; }), 2400);
  }, []);

  const whereIs = (a: Actor) => along(a.from, a.path, performance.now() - a.t0);

  /* live connection */
  useEffect(() => {
    if (!me) return;
    const mine = actors.current;
    if (!mine.has(me)) mine.set(me, { from: nearestFree({ x: 200 + Math.random() * 100, y: 710 + Math.random() * 50 }), path: [], t0: performance.now(), seen: Infinity, look: 0 });
    const list = () => setOnline([...mine.keys()]);
    list();
    const here = () => { const a = mine.get(me)!, p = whereIs(a); const rest = a.path.slice(remaining(a)); conn.send({ t: "here", id: me, at: { x: p.x, y: p.y }, path: rest }); };
    const conn = connect(league, (m: Msg) => {
      if (m.id === me) return;
      const known = mine.get(m.id);
      if (known) known.seen = performance.now();
      if (m.t === "bye") { mine.delete(m.id); list(); }
      else if (m.t === "hello") here();
      else if (m.t === "nudge") void refresh();
      else if (m.t === "here") {
        mine.set(m.id, { from: m.at, path: m.path, t0: performance.now(), seen: performance.now(), look: known?.look ?? 0 });
        if (!known) { list(); void refresh(); }
      }
      else if (m.t === "say") say(m.id, m.text);
      else if (m.t === "emote") emote(m.id, m.emote);
    }, (ok) => { setUp(ok); if (ok) { conn.send({ t: "hello", id: me }); here(); } });
    live.current = conn;
    const beat = setInterval(() => {
      here();
      const old = [...mine].filter(([, a]) => performance.now() - a.seen > 40_000);
      old.forEach(([id]) => mine.delete(id));
      if (old.length) list();
    }, 12_000);
    const bye = () => conn.send({ t: "bye", id: me });
    addEventListener("pagehide", bye);
    return () => { clearInterval(beat); removeEventListener("pagehide", bye); bye(); conn.close(); live.current = null; };
  }, [me, league, refresh, say, emote]);

  /* movement and camera run outside React */
  useEffect(() => {
    if (!me) return;
    let frame = 0, cam: Pt | null = null, last = performance.now();
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (now: number) => {
      for (const [id, a] of actors.current) {
        const p = whereIs(a), el = nodes.current.get(id);
        if (el) {
          el.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
          el.style.zIndex = String(Math.round(p.y));
          el.classList.toggle("walking", !p.done);
          if (Math.abs(p.dx) > 6) a.look = Math.sign(p.dx);
          el.dataset.look = String(a.look);
        }
        if (id === me) {
          if (p.done && goal.current) { setOpen(goal.current); goal.current = null; }
          const box = stage.current!, w = box.clientWidth, h = box.clientHeight;
          const x = w >= WORLD.w ? (WORLD.w - w) / 2 : Math.min(WORLD.w - w, Math.max(0, p.x - w / 2));
          const y = Math.min(WORLD.h - h + 84, Math.max(-64, p.y - h * 0.56));
          const ease = !cam || calm.matches ? 1 : 1 - Math.exp(-(now - last) / 160);
          cam = { x: (cam?.x ?? x) + (x - (cam?.x ?? x)) * ease, y: (cam?.y ?? y) + (y - (cam?.y ?? y)) * ease };
          world.current!.style.transform = `translate3d(${-cam.x}px,${-cam.y}px,0)`;
        }
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [me]);

  const walk = useCallback((to: Pt, then: Spot | null = null) => {
    const a = me && actors.current.get(me);
    if (!a) return;
    const p = whereIs(a), from = { x: p.x, y: p.y };
    Object.assign(a, { from, path: route(from, to), t0: performance.now() });
    goal.current = then;
    live.current?.send({ t: "here", id: me, at: from, path: a.path });
  }, [me]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const d = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] }[e.key];
      if (!d || !me || (e.target as HTMLElement).closest("input,dialog")) return;
      e.preventDefault();
      const p = whereIs(actors.current.get(me)!);
      walk({ x: p.x + d[0], y: p.y + d[1] });
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [me, walk]);

  const speak = (text: string) => { const t = text.trim().slice(0, CHAT_MAX); if (!t || !me) return; say(me, t); live.current?.send({ t: "say", id: me, text: t }); setTalk(false); };
  const doEmote = (e: Emote) => { if (!me) return; emote(me, e); live.current?.send({ t: "emote", id: me, emote: e }); setTalk(false); };

  const members = useMemo(() => new Map(state?.members.map((m) => [m.id, m])), [state]);
  if (!state) return (
    <main className="splash"><h1 className="sign">Weltmeister</h1>
      {error ? <><p role="alert">{error}</p><button className="btn" onClick={() => void refresh()}>Try again</button></> : <p role="status">Clearing the snow…</p>}</main>
  );

  const mine = members.get(state.me)!;
  const next = state.round?.sessions.find((s) => s.status === "open");
  const lastWin = state.bets.find((b) => b.player === state.me && b.status === "won")?.legs.map((l) => l.pos).slice(0, 3);
  const asleep = state.members.filter((m) => !online.includes(m.id));

  return (
    <main className="stage" ref={stage}>
      <h1 className="sr">{state.league.name} lobby</h1>
      <div className="world" ref={world} style={{ width: WORLD.w, height: WORLD.h }} onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        walk({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}>
        <Scene />
        <div className="car a"><Car color="#d8222f" trim="#ffd43b" /></div><div className="car b"><Car color="#19b8a6" trim="#10282b" /></div>
        <Barrier />
        <BetKiosk label={next ? `${SESSION[next.kind]} open` : "Betting closed"} picks={lastWin?.length ? lastWin : [1, 2, 9]} />
        <Casino /><Podium top={state.members} /><Fire /><Trees />
        {(Object.keys(SPOTS) as Spot[]).map((s) => (
          <button key={s} className="spot" aria-label={`Go to ${SPOT_NAME[s]}`} style={{ left: SPOTS[s].x - 6, top: SPOTS[s].y - 10, width: SPOTS[s].w + 12, height: SPOTS[s].h + 20, zIndex: SPOTS[s].y + SPOTS[s].h + 1 }}
            onClick={(e) => { e.stopPropagation(); walk(SPOTS[s].door, s); }} />
        ))}
        {asleep.slice(0, NAPS.length).map((m, i) => (
          <div key={m.id} className="actor nap" style={{ transform: `translate(${NAPS[i].x}px,${NAPS[i].y}px)`, zIndex: NAPS[i].y }} data-look={NAPS[i].x < FIRE.x ? 1 : -1}>
            <svg width="96" height="110" viewBox="-48 -100 96 110" aria-hidden="true"><PenguinArt team={m.team} asleep /></svg><span className="tag">{m.name}, away</span>
          </div>
        ))}
        {online.map((id) => {
          const m = members.get(id);
          if (!m) return null;
          return (
            <div key={id} ref={(el) => { if (el) nodes.current.set(id, el); else nodes.current.delete(id); }} className={`actor${id === state.me ? " me" : ""}`}>
              <div className={`pose ${acts[id]?.emote ?? ""}`} key={acts[id]?.n ?? 0}>
                <svg width="96" height="110" viewBox="-48 -100 96 110" aria-hidden="true">
                  {id === state.me && <ellipse cx="0" cy="1" rx="33" ry="10" fill="none" stroke={teamOf(m.team).body} strokeWidth="3" />}
                  <PenguinArt team={m.team} look={0} />
                </svg>
              </div>
              <span className="tag">{id === state.me ? "You" : m.name}</span>
              {says[id] && <p className="bubble" key={says[id].n}>{says[id].text}</p>}
            </div>
          );
        })}
      </div>
      <div className="snow" aria-hidden="true" />

      <header className="hud top">
        <button className="chip points" onClick={() => setOpen("podium")} aria-label={`${mine.balance} points. Open standings`}><span className="sign">{mine.balance.toLocaleString("en")}</span> pts</button>
        <button className="chip next" onClick={() => setOpen("bets")}>{next ? <Lock state={state} skew={skew} /> : "Betting closed"}</button>
      </header>
      {(error || !up) && <p className="notice" role="alert">{error || "Reconnecting to the lobby…"}</p>}
      <p className="sr" aria-live="polite">{Object.entries(says).filter(([id]) => id !== me).map(([id, s]) => `${members.get(id)?.name}: ${s.text}`).join(". ")}</p>

      <footer className="hud bottom">
        {talk && (
          <div className="quick" id="quick">
            {([["wave", "Wave"], ["dance", "Dance"], ["slide", "Belly slide"]] as const).map(([e, label]) => <button key={e} className="act" onClick={() => doEmote(e)}>{label}</button>)}
            {LINES.map((l) => <button key={l} onClick={() => speak(l)}>{l}</button>)}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); const i = e.currentTarget.elements.namedItem("say") as HTMLInputElement; speak(i.value); i.value = ""; i.blur(); }}>
          <input name="say" aria-label="Say something" placeholder="Say something" maxLength={CHAT_MAX} autoComplete="off" enterKeyHint="send" />
          <button type="button" className="face" aria-label="Emotes and quick chat" aria-expanded={talk} aria-controls="quick" onClick={() => setTalk(!talk)}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 14q4 4 8 0M9 9v.6M15 9v.6" /></svg>
          </button>
        </form>
      </footer>

      {open === "bets" && <BetSheet state={state} changed={changed} close={() => setOpen(null)} />}
      {open === "casino" && <BlackjackSheet state={state} changed={changed} close={() => setOpen(null)} />}
      {open === "podium" && <StandingsSheet state={state} online={online} changed={changed} close={() => setOpen(null)} leave={onLeave} />}
    </main>
  );
}

/** How many waypoints have already been passed. */
function remaining(a: Actor) {
  let ms = performance.now() - a.t0, from = a.from, i = 0;
  for (; i < a.path.length; i++) {
    const need = (Math.hypot(a.path[i].x - from.x, a.path[i].y - from.y) / 170) * 1000;
    if (ms < need) break;
    ms -= need; from = a.path[i];
  }
  return i;
}

function Lock({ state, skew }: { state: GameState; skew: number }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, []);
  const s = state.round!.sessions.find((x) => x.status === "open")!;
  return <>{state.league.replay ? `${state.round!.place}: ${SESSION[s.kind].toLowerCase()} open` : `${SESSION[s.kind]} locks ${until(Date.parse(s.start) - Date.now() - skew)}`}</>;
}
