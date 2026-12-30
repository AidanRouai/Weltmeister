"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
export const hosted = Boolean(url && key);
let sb: SupabaseClient | undefined;
export const supabase = () => (sb ??= createClient(url!, key!, { auth: { flowType: "implicit" } }));

/** Local play: each browser tab is its own player, so two tabs can be two friends. */
function localId() {
  let id = sessionStorage.getItem("player");
  if (!id) {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    id = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  }
  sessionStorage.setItem("player", id);
  return id;
}

export async function token(): Promise<string | null> {
  if (hosted) return (await supabase().auth.getSession()).data.session?.access_token ?? null;
  return `dev:${localId()}`;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
export async function api<T>(query: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/game${query}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${await token()}`, ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError("You seem to be offline. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({ error: "The server sent an unreadable reply. Try again." }));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status);
  return data;
}
