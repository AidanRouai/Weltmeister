"use client";
import { hosted, supabase } from "./client.ts";
import { canStand, type Pt } from "./walk.ts";

/** Lobby chatter between browsers. Points and bets never travel this way. */
export type Msg =
  | { t: "hello" | "bye" | "nudge"; id: string }
  | { t: "here"; id: string; at: Pt; path: Pt[] }
  | { t: "say"; id: string; text: string }
  | { t: "emote"; id: string; emote: Emote };
export const EMOTES = ["wave", "dance", "slide"] as const;
export type Emote = (typeof EMOTES)[number];
export const CHAT_MAX = 60;

const point = (p: any): p is Pt => Number.isFinite(p?.x) && Number.isFinite(p?.y) && canStand(p);
function valid(m: any): m is Msg {
  if (typeof m?.id !== "string") return false;
  if (["hello", "bye", "nudge"].includes(m.t)) return true;
  if (m.t === "here") return point(m.at) && Array.isArray(m.path) && m.path.length < 60 && m.path.every(point);
  if (m.t === "say") return typeof m.text === "string" && m.text.length > 0 && m.text.length <= CHAT_MAX;
  return m.t === "emote" && EMOTES.includes(m.emote);
}

export function connect(league: string, onMsg: (m: Msg) => void, onUp: (up: boolean) => void) {
  const receive = (m: unknown) => { if (valid(m)) onMsg(m); };
  if (hosted) {
    const ch = supabase().channel(`lobby:${league}`);
    ch.on("broadcast", { event: "m" }, ({ payload }) => receive(payload)).subscribe((s) => onUp(s === "SUBSCRIBED"));
    return { send: (m: Msg) => void ch.send({ type: "broadcast", event: "m", payload: m }), close: () => void supabase().removeChannel(ch) };
  }
  const ch = new BroadcastChannel(`lobby:${league}`);
  ch.onmessage = (e) => receive(e.data);
  queueMicrotask(() => onUp(true));
  return { send: (m: Msg) => ch.postMessage(m), close: () => ch.close() };
}
