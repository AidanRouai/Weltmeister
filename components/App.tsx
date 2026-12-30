"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, hosted, supabase } from "@/lib/client.ts";
import { TEAMS, type TeamId } from "@/lib/teams.ts";
import { Lobby } from "./Lobby.tsx";
import { PenguinIcon } from "./Penguin.tsx";

type League = { id: string; name: string; season: number; replay: boolean };

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [leagues, setLeagues] = useState<League[] | null>(null);
  const [league, setLeague] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const query = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1));
    const join = query.get("join") ?? "";
    setCode(join);
    if (!hosted) return setSignedIn(true);
    // Google or Supabase sends people back with an error when sign-in is cancelled or fails.
    const failed = query.get("error") ?? hash.get("error");
    if (failed) {
      setProblem(failed === "access_denied" ? "Sign-in was cancelled. Try again when you're ready." : "Google sign-in didn't work. Please try again.");
      history.replaceState(null, "", join ? `/?join=${encodeURIComponent(join)}` : "/");
    }
    const { data } = supabase().auth.onAuthStateChange((_, s) => setSignedIn(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = useCallback(async () => {
    try { setError(""); setLeagues((await api<{ leagues: League[] }>("")).leagues); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    void load().then(() => { const last = sessionStorage.getItem("league"); if (last && !new URLSearchParams(location.search).get("join")) setLeague(last); });
  }, [signedIn, load]);
  const enter = (id: string) => { sessionStorage.setItem("league", id); history.replaceState(null, "", "/"); setCode(""); setLeague(id); };
  const leave = useCallback(() => { sessionStorage.removeItem("league"); setLeague(null); void load(); }, [load]);

  if (league) return <Lobby league={league} onLeave={leave} />;
  return (
    <main className="front">
      <h1 className="sign">Weltmeister</h1>
      <p className="lede">Bet points on Formula 1 with your friends. Lose them at blackjack. Be a penguin.</p>
      {error ? <div className="panel"><p role="alert">{error}</p><button className="btn" onClick={() => void load()}>Try again</button></div>
        : signedIn === false ? <SignIn problem={problem} /> : !leagues ? <p role="status">Clearing the snow…</p> : <Door leagues={leagues} code={code} enter={enter} />}
    </main>
  );
}

function SignIn({ problem }: { problem: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Coming back with the browser's back button restores the page as it was left: still busy.
  useEffect(() => {
    const back = () => setBusy(false);
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);
  const go = async () => {
    setBusy(true); setError("");
    const join = new URLSearchParams(location.search).get("join");
    const redirectTo = `${location.origin}/${join ? `?join=${encodeURIComponent(join)}` : ""}`;
    const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) { setError(`Google sign-in could not start: ${error.message}`); setBusy(false); }
  };
  return <div className="panel">{(error || problem) && <p className="bad" role="alert">{error || problem}</p>}<button className="btn" disabled={busy} onClick={() => void go()}>{busy ? "Opening Google…" : "Continue with Google"}</button><p className="hint">If Google refuses to open inside a chat app, open this link in Safari or Chrome.</p></div>;
}

function Door({ leagues, code, enter }: { leagues: League[]; code: string; enter: (id: string) => void }) {
  const [mode, setMode] = useState<"pick" | "join" | "create">(code ? "join" : leagues.length ? "pick" : "create");
  const [team, setTeam] = useState<TeamId>("mclaren");
  const [replay, setReplay] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    try { enter((await api<{ league: string }>("", { action: mode, name: f.get("name"), team, league: f.get("league"), code: f.get("code"), replay })).league); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };
  if (mode === "pick") return (
    <div className="panel"><h2>Your leagues</h2>
      <ul className="leagues">{leagues.map((l) => <li key={l.id}><button onClick={() => enter(l.id)}><b>{l.name}</b><small>{l.season}{l.replay ? " replay" : " season"}</small></button></li>)}</ul>
      <div className="seg"><button onClick={() => setMode("join")}>Join a league</button><button onClick={() => setMode("create")}>Start a league</button></div></div>
  );
  return (
    <form className="panel" onSubmit={submit}>
      <div className="maker"><PenguinIcon team={team} size={104} /></div>
      <fieldset><legend>Team colours: {TEAMS[team].name}</legend>
        <div className="swatches">{(Object.keys(TEAMS) as TeamId[]).map((t) => <button type="button" key={t} aria-label={TEAMS[t].name} aria-pressed={t === team} onClick={() => setTeam(t)} style={{ background: `linear-gradient(${TEAMS[t].body} 62%, ${TEAMS[t].trim} 62%)` }} />)}</div></fieldset>
      <label>Your name<input name="name" required maxLength={16} autoComplete="nickname" /></label>
      {mode === "join" ? <label>Invite code<input name="code" required defaultValue={code} autoCapitalize="characters" autoComplete="off" /></label> : <>
        <label>League name<input name="league" required maxLength={30} autoComplete="off" /></label>
        <fieldset><legend>Season</legend><div className="seg"><button type="button" aria-pressed={replay} onClick={() => setReplay(true)}>Replay 2026</button><button type="button" aria-pressed={!replay} onClick={() => setReplay(false)}>Live 2027</button></div>
          <p className="hint">{replay ? "Play through 2026 using real results. You decide when each session runs." : "Follows the real calendar. Betting opens once the 2027 dates are published."}</p></fieldset></>}
      {error && <p className="bad" role="alert">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? "One moment…" : mode === "join" ? "Join the league" : "Start the league"}</button>
      <button type="button" className="quiet" onClick={() => { setError(""); setMode(mode === "join" ? "create" : "join"); }}>{mode === "join" ? "Start a new league instead" : "I have an invite code"}</button>
    </form>
  );
}
