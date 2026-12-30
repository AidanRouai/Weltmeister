import { teamOf } from "@/lib/teams.ts";

const INK = "#1c2233";
/** Feet at (0,0). About 90 units tall. */
export function PenguinArt({ team, look = 0, asleep = false }: { team: string; look?: number; asleep?: boolean }) {
  const { body, trim } = teamOf(team);
  const e = look * 1.5, b = look * 1.6;
  return (
    <>
      <ellipse cx="0" cy="1" rx="27" ry="7" fill="#17305c" opacity=".2" />
      <g className="peng-body">
        <ellipse className="foot-l" cx="-10" cy="-1" rx="10" ry="5" fill="#f59a23" /><ellipse className="foot-r" cx="10" cy="-1" rx="10" ry="5" fill="#f59a23" />
        <path d="M-20 -44Q-33 -30 -27 -14Q-20 -20 -18 -30Z" fill={body} />
        <path className="wing" d="M20 -44Q33 -30 27 -14Q20 -20 18 -30Z" fill={body} />
        <path d="M0 -82C20 -82 22 -62 23 -46C28 -18 20 -3 0 -3C-20 -3 -28 -18 -23 -46C-22 -62 -20 -82 0 -82Z" fill={body} />
        <path d={`M${look} -68C${14 + look} -68 ${15 + look} -54 16 -42C20 -18 14 -7 0 -7C-14 -7 -20 -18 -16 -42C${-15 + look} -54 ${-14 + look} -68 ${look} -68Z`} fill="#fff" />
        {asleep
          ? <path d="M-10 -58q4 4 8 0M2 -58q4 4 8 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          : <><ellipse cx={-6 + e} cy="-58" rx="2.7" ry="3.6" fill={INK} /><ellipse cx={6 + e} cy="-58" rx="2.7" ry="3.6" fill={INK} /></>}
        <path d={`M${-6 + b} -52Q${b} -56 ${6 + b} -52Q${b} -44 ${-6 + b} -52Z`} fill="#f59a23" />
        <path d="M-22 -43Q0 -32 22 -43L23 -35Q0 -24 -23 -35ZM8 -33L17 -36L18 -17L9 -16Z" fill={trim} />
        <path d="M-19 -69Q-17 -88 0 -88Q17 -88 19 -69Q0 -75 -19 -69Z" fill={trim} /><circle cx="0" cy="-89" r="5" fill="#fff" />
      </g>
    </>
  );
}
export const PenguinIcon = ({ team, size = 40 }: { team: string; size?: number }) => (
  <svg width={size} height={size} viewBox="-48 -97 96 104" aria-hidden="true"><PenguinArt team={team} /></svg>
);
