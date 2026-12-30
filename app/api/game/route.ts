import { playerFrom } from "@/lib/auth.ts";
import { db } from "@/lib/db.ts";
import { act, GameError, getState, myLeagues } from "@/lib/game.ts";

export const maxDuration = 30;

async function answer(run: () => Promise<unknown>) {
  try {
    return Response.json(await run(), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof GameError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "The server had a problem. Try again in a moment." }, { status: 500 });
  }
}

export const GET = (req: Request) => answer(async () => {
  const d = await db();
  const player = await playerFrom(req, d);
  const league = new URL(req.url).searchParams.get("league");
  return league ? getState(d, player, league) : { leagues: await myLeagues(d, player) };
});

export const POST = (req: Request) => answer(async () => {
  const d = await db();
  const player = await playerFrom(req, d);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") throw new GameError("That request was not readable.");
  return act(d, player, body);
});
