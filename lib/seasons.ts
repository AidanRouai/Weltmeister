import s2025 from "../data/2025.json" with { type: "json" };
import s2026 from "../data/2026.json" with { type: "json" };
import type { Db } from "./db.ts";
import { fetchSeason } from "./jolpica.ts";
import type { Season } from "./types.ts";

export const PAST = [s2025, s2026] as unknown as Season[];
export const REPLAY_SEASON = 2026;
const HOUR = 3600_000;
const busy = new Map<number, Promise<Season>>();

/** Finished seasons ship with the app; the live one is cached and refreshed from Jolpica. */
export async function loadSeason(db: Db, season: number, now: number): Promise<Season> {
  const past = PAST.find((s) => s.season === season);
  if (past) return past;
  const [row] = await db.q("select data, fetched_at from season_cache where season = $1", [season]);
  const cached = row?.data as Season | undefined;
  const age = row ? now - new Date(row.fetched_at).getTime() : Infinity;
  // Refresh more often while a finished session is still waiting for its result.
  const waiting = cached?.rounds.some((r) => Object.entries(r.start).some(([k, at]) => {
    const since = now - Date.parse(at!);
    return since > 2 * HOUR && since < 72 * HOUR && !r.results[k as "race"]?.length;
  }));
  if (cached && age < (waiting ? HOUR / 2 : 12 * HOUR)) return cached;
  if (!busy.has(season)) {
    busy.set(season, fetchSeason(season).then(async (data) => {
      await db.q(
        `insert into season_cache (season, data, fetched_at) values ($1, $2, $3)
         on conflict (season) do update set data = excluded.data, fetched_at = excluded.fetched_at`,
        [season, JSON.stringify(data), new Date(now)],
      );
      return data;
    }).finally(() => busy.delete(season)));
  }
  try {
    return await busy.get(season)!;
  } catch (e) {
    if (cached) return cached; // Jolpica is down: keep playing on the last good copy
    throw e;
  }
}
