import { createClient } from "@supabase/supabase-js";
import type { Db } from "./db.ts";
import { GameError } from "./game.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
const seen = new Set<string>();

/** Turns the request's bearer token into a player id. */
export async function playerFrom(req: Request, db: Db): Promise<string> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  let id = "", email: string | null = null;
  if (url && key) {
    const { data } = await createClient(url, key, { auth: { persistSession: false } }).auth.getUser(token);
    id = data.user?.id ?? "";
    email = data.user?.email ?? null;
  } else if (process.env.NODE_ENV === "development") {
    // Local play only: the browser makes up its own id. Never enabled in a production build.
    id = /^dev:([0-9a-f-]{36})$/.exec(token)?.[1] ?? "";
  } else throw new GameError("Sign-in is not set up on this server.", 503);
  if (!id) throw new GameError("Please sign in again.", 401);
  if (!seen.has(id)) {
    await db.q("insert into players (id, email) values ($1, $2) on conflict (id) do nothing", [id, email]);
    seen.add(id);
  }
  return id;
}
