import type { Driver, Kind, Result, Round, Season } from "./types.ts";

type Raw = Record<string, any>;
const KEY: Record<Kind, [string, string]> = {
  race: ["results", "Results"],
  quali: ["qualifying", "QualifyingResults"],
  sprint: ["sprint", "SprintResults"],
};

export function emptySeason(season: number, calendar: Raw[]): Season {
  const at = (s?: Raw) => (s?.date ? `${s.date}T${s.time ?? "12:00:00Z"}` : undefined);
  return {
    season,
    drivers: {},
    rounds: calendar.map((r): Round => ({
      round: +r.round,
      name: r.raceName,
      place: r.Circuit.Location.locality,
      start: { quali: at(r.Qualifying), sprint: at(r.Sprint), race: at(r) },
      results: {},
    })),
  };
}

/** Merge one page of Jolpica results. Pages can split a race, so rows are appended. */
export function mergePage(s: Season, kind: Kind, races: Raw[]) {
  for (const r of races) {
    const round = s.rounds.find((x) => x.round === +r.round);
    if (!round) continue;
    const rows = (round.results[kind] ??= []);
    for (const x of r[KEY[kind][1]] ?? []) {
      const d = x.Driver;
      const driver: Driver = { id: d.driverId, name: `${d.givenName} ${d.familyName}`, code: d.code, num: x.number };
      s.drivers[driver.id] = driver;
      if (rows.some((y) => y.d === driver.id)) continue;
      const started = !(x.positionText === "W" || x.status === "Did not start");
      const row: Result = {
        d: driver.id,
        pos: +x.position,
        team: x.Constructor.constructorId,
        started,
        finished: kind === "quali" || ["Finished", "Lapped"].includes(x.status) || /^\+/.test(x.status ?? ""),
      };
      rows.push(row);
    }
    rows.sort((a, b) => a.pos - b.pos);
  }
}

const API = "https://api.jolpi.ca/ergast/f1";

/** Fetch a whole season. Requests run one at a time to respect Jolpica's rate limit. */
export async function fetchSeason(season: number): Promise<Season> {
  const get = async (path: string) => {
    const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!res.ok) throw new Error(`Jolpica returned ${res.status} for ${path}`);
    return (await res.json()).MRData;
  };
  const cal = await get(`${season}.json?limit=100`);
  const out = emptySeason(season, cal.RaceTable.Races);
  if (!out.rounds.length) return out;
  for (const kind of ["race", "quali", "sprint"] as Kind[]) {
    for (let offset = 0, total = 1; offset < total; offset += 100) {
      const page = await get(`${season}/${KEY[kind][0]}.json?limit=100&offset=${offset}`);
      total = +page.total;
      mergePage(out, kind, page.RaceTable.Races);
    }
  }
  return out;
}
