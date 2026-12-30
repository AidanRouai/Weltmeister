/** Team-inspired colours only: no logos or official artwork. */
export const TEAMS = {
  mercedes: { name: "Mercedes", body: "#19b8a6", trim: "#10282b" },
  ferrari: { name: "Ferrari", body: "#d8222f", trim: "#ffd43b" },
  mclaren: { name: "McLaren", body: "#ff8a1f", trim: "#23262e" },
  red_bull: { name: "Red Bull", body: "#23356f", trim: "#e8344a" },
  aston_martin: { name: "Aston Martin", body: "#0f7a5a", trim: "#c8e64a" },
  alpine: { name: "Alpine", body: "#3d7fe8", trim: "#ff8fc4" },
  williams: { name: "Williams", body: "#1f56c4", trim: "#9fd8ff" },
  rb: { name: "Racing Bulls", body: "#e9edf7", trim: "#3350c9" },
  haas: { name: "Haas", body: "#4a4f5c", trim: "#ff4b55" },
  audi: { name: "Audi", body: "#a9aeb8", trim: "#e0262f" },
  cadillac: { name: "Cadillac", body: "#1d1f26", trim: "#d9b65a" },
} as const;
export type TeamId = keyof typeof TEAMS;
export const isTeam = (t: unknown): t is TeamId => typeof t === "string" && Object.hasOwn(TEAMS, t);
export const teamOf = (t: string) => (isTeam(t) ? TEAMS[t] : { name: t, body: "#6b7a90", trim: "#ffffff" });
