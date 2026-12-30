export type Kind = "quali" | "sprint" | "race";
export const KINDS: Kind[] = ["quali", "sprint", "race"];
/** pos is the published classification. started=false means the bet is refunded. */
export type Result = { d: string; pos: number; team: string; started: boolean; finished: boolean };
export type Round = {
  round: number;
  name: string;
  place: string;
  start: Partial<Record<Kind, string>>;
  results: Partial<Record<Kind, Result[]>>;
};
export type Driver = { id: string; name: string; code: string; num: string };
export type Season = { season: number; rounds: Round[]; drivers: Record<string, Driver> };
export type Leg = { d: string; pos: number };
