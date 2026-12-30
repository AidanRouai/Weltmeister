import type { Kind } from "@/lib/types.ts";
export const SESSION: Record<Kind, string> = { quali: "Qualifying", sprint: "Sprint", race: "Race" };
export const pts = (n: number) => `${n.toLocaleString("en")} pts`;
export const times = (m: number) => `${m >= 100 ? Math.floor(m) : m.toFixed(m >= 10 ? 1 : 2)}x`;
export function until(ms: number) {
  if (ms <= 60_000) return "now";
  const m = Math.floor(ms / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `in ${d}d ${h % 24}h` : h ? `in ${h}h ${m % 60}m` : `in ${m}m`;
}
