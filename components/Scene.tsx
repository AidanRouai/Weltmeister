import { memo } from "react";
import { FIRE, SPOTS, WORLD } from "@/lib/walk.ts";

const n = (k: number) => Array.from({ length: k }, (_, i) => i);
const RED = "#d92038", NAVY = "#1c3f7c", SNOW = "#fbfdff", SHADE = "#cfe3f1", GREEN = "#2f8a78";
export const TRACK = "M-60 400H500Q588 400 588 490V1500";

function Yacht({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M0 0H128Q118 26 98 28H22Q6 22 0 0Z" fill="#fff" /><rect x="2" y="5" width="122" height="4" fill={RED} />
      <rect x="24" y="-17" width="72" height="18" rx="5" fill="#e6eef6" /><rect x="38" y="-31" width="40" height="15" rx="5" fill="#fff" />
      <rect x="32" y="-12" width="54" height="8" rx="3" fill={NAVY} /><path d="M58 -31V-46" stroke="#fff" strokeWidth="3" />
      <path d="M22 -16q8 -8 18 -5t20 -2t20 2t17 5z" fill={SNOW} /><path d="M36 -30q10 -8 22 -4t22 4z" fill={SNOW} />
    </g>
  );
}
export function Fir({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse cx="4" cy="1" rx="34" ry="8" fill="#a9c8de" opacity=".6" /><rect x="-5" y="-14" width="10" height="15" fill="#7a5238" />
      <path d="M0 -58L38 -9H-38Z" fill="#23715c" /><path d="M0 -88L29 -38H-29Z" fill="#2b8a6a" />
      <path d="M0 -88L14 -64Q7 -58 0 -63T-14 -64ZM-29 -38l9 -15q8 8 18 3t22 -3l9 15q-14 -8 -29 -4t-29 4z" fill={SNOW} />
    </g>
  );
}

const HOUSES: [number, number, number, string][] = [
  [-10, 58, 88, "#f7d9a0"], [48, 54, 64, "#ee9f86"], [102, 50, 104, "#fff1d6"], [152, 56, 74, "#f3b49b"],
  [420, 54, 82, "#ee9f86"], [474, 56, 112, "#f7d9a0"], [530, 50, 70, "#fff1d6"], [580, 70, 96, "#f3b49b"],
];

export const Scene = memo(function Scene() {
  return (
    <svg className="scene" width={WORLD.w} height={WORLD.h} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} aria-hidden="true">
      <rect x="-700" y="-300" width="2040" height="560" fill="#8ed3ee" />
      <path d="M-20 130L90 54L190 104L330 20L460 92L560 44L670 116V240H-20Z" fill="#7fa9c4" />
      <path d="M90 54L38 90l26 -6l22 12l26 -14l34 10zM330 20L262 61l30 -4l26 14l30 -16l54 10zM560 44l-44 22l26 -2l20 12l24 -12l34 14z" fill={SNOW} />
      {HOUSES.map(([x, w, h, c]) => (
        <g key={x}>
          <rect x={x} y={232 - h} width={w} height={h} fill={c} />
          {n(Math.floor((h - 18) / 22)).flatMap((r) => n(3).map((k) => <rect key={`${r}${k}`} x={x + 7 + (k * (w - 10)) / 3} y={246 - h + r * 22} width="9" height="13" rx="1" fill={(r + k + x) % 4 ? "#5b8fa3" : "#ffd97a"} />))}
          <path d={`M${x - 3} ${234 - h}q-2 -12 8 -13h${w - 10}q10 1 8 13q-7 7 -14 1t-14 1t-14 -1z`} fill={SNOW} />
        </g>
      ))}
      {/* the old casino palace carries the name */}
      <rect x="212" y="128" width="204" height="104" fill="#fff6e2" />
      <path d="M220 128Q220 82 246 82T272 128ZM356 128Q356 82 382 82T408 128Z" fill={GREEN} /><path d="M272 128L314 98L356 128Z" fill="#f0dcae" />
      <path d="M223 104Q228 81 246 81T269 104q-12 7 -23 0t-23 0zM359 104Q364 81 382 81T405 104q-12 7 -23 0t-23 0zM280 122L314 97L348 122q-17 -9 -34 -3t-34 3z" fill={SNOW} />
      {n(8).map((i) => <path key={i} d={`M${222 + i * 24} 232v-34a8 8 0 0 1 16 0v34Z`} fill="#5b8fa3" />)}
      <rect x="198" y="140" width="232" height="40" rx="5" fill={NAVY} /><text x="314" y="170" fontSize="31" fill="#fff" textAnchor="middle" className="sign">Weltmeister</text>
      <path d="M198 141q14 -9 34 -4t42 -2t48 2t54 -2t54 6z" fill={SNOW} />
      {/* harbour */}
      <rect x="-700" y="232" width="2040" height="108" fill="#1480b4" />
      <path d="M20 252h30M190 246h40M470 250h34M330 318h36M20 322h26M600 300h22" stroke="#7fd0ea" strokeWidth="3" strokeLinecap="round" />
      <path d="M176 312l22 -8l26 5l8 9l-30 7zM500 322l18 -9l30 4l6 9l-34 5z" fill="#e4f3fd" />
      <Yacht x={24} y={284} k={1.1} /><Yacht x={250} y={276} k={1.2} /><Yacht x={448} y={284} k={1.05} />
      {/* ground, then the circuit: start straight along the quay, then right-hander down the hill */}
      <rect x="-700" y="338" width="2040" height="1500" fill="#edf6fc" />
      <path d="M130 660Q230 700 250 780T200 1010T300 1230L420 1240Q330 1060 380 940T420 790Q360 760 330 680T300 480H190Q200 600 130 660Z" fill="#dcebf6" />
      {n(34).map((i) => <ellipse key={i} cx={30 + ((i * 137) % 480)} cy={490 + ((i * 211) % 660)} rx={8 + (i % 4) * 4} ry="3" fill={SHADE} opacity=".7" />)}
      <path d={TRACK} fill="none" stroke="#fff" strokeWidth="108" /><path d={TRACK} fill="none" stroke="#454b5e" strokeWidth="98" />
      <path d={TRACK} fill="none" stroke="#575e73" strokeWidth="34" opacity=".55" />
      {n(6).map((i) => <path key={i} d={`M${40 + i * 58} ${i % 2 ? 412 : 374}h-10v22h10`} fill="none" stroke="#fff" strokeWidth="3" />)}
      <path d="M396 354v92" stroke="#fff" strokeWidth="8" /><path d="M392 354v92M400 360v86" stroke="#23283a" strokeWidth="4" strokeDasharray="6 6" />
      <path d="M-60 342H520Q653 342 653 480V1500" fill="none" stroke="#fff" strokeWidth="11" /><path d="M-60 342H520Q653 342 653 480V1500" fill="none" stroke={RED} strokeWidth="11" strokeDasharray="26 26" />
    </svg>
  );
});

/** Drawn above the cars, so the track sits behind the near barrier. */
export const Barrier = memo(function Barrier() {
  const d = "M-60 462H494Q526 462 526 494V1500";
  return (
    <svg className="scene" style={{ zIndex: 462 }} width={WORLD.w} height={WORLD.h} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} aria-hidden="true">
      <path d={d} fill="none" stroke="#fff" strokeWidth="15" /><path d={d} fill="none" stroke={RED} strokeWidth="15" strokeDasharray="28 28" />
      <path d="M-60 474Q-30 460 0 471T60 470T130 472T200 469T270 473T340 470T410 472T484 470Q518 470 518 506T516 580T519 660T516 750T519 840T516 930T519 1020T516 1110T519 1200V1500" fill="none" stroke={SNOW} strokeWidth="15" strokeLinecap="round" />
    </svg>
  );
});

export const Car = ({ color, trim }: { color: string; trim: string }) => (
  <svg width="84" height="40" viewBox="-40 -20 80 40" aria-hidden="true">
    {[-22, 12].flatMap((x) => [-18, 10].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="14" height="8" rx="2" fill="#14161f" />))}
    <path d="M-29 -7L6 -8L34 -3V3L6 8L-29 7Z" fill={color} /><rect x="-36" y="-13" width="8" height="26" rx="2" fill={trim} /><rect x="30" y="-14" width="6" height="28" rx="2" fill={trim} />
    <ellipse cx="-3" cy="0" rx="7" ry="5" fill="#fff" />
  </svg>
);

const box = (s: { x: number; y: number; w: number; h: number }, pad = 40) => ({
  className: "building", width: s.w + pad * 2, height: s.h + pad * 2, viewBox: `${-pad} ${-pad} ${s.w + pad * 2} ${s.h + pad * 2}`,
  style: { left: s.x - pad, top: s.y - pad, zIndex: s.y + s.h }, "aria-hidden": true as const,
});

export const BetKiosk = ({ label, picks }: { label: string; picks: number[] }) => (
  <svg {...box(SPOTS.bets)}>
    <path d="M8 134H178V62H150Z" fill="#a9c8de" opacity=".5" />
    <rect x="6" y="34" width="148" height="98" rx="5" fill="#fff6e2" /><rect x="18" y="50" width="124" height="44" rx="4" fill={NAVY} />
    {picks.map((p, i) => <text key={i} x={42 + i * 38} y="82" fontSize="27" fill="#fff" textAnchor="middle" className="sign">{p}</text>)}
    <text x="80" y="118" fontSize="15" fontWeight="700" fill={NAVY} textAnchor="middle">{label}</text>
    <path d="M-6 38L12 0H148L166 38Z" fill={NAVY} /><text x="80" y="31" fontSize="28" fill="#fff" textAnchor="middle" className="sign">Bets</text>
    <path d="M6 6Q8 -8 24 -7H138Q154 -7 154 6Q142 12 128 5T100 6T72 4T42 7T6 6Z" fill={SNOW} />
    <path d="M4 134q12 -8 30 -5t44 1t44 -2t34 6z" fill={SNOW} />
  </svg>
);

export const Casino = () => (
  <svg {...box(SPOTS.casino)}>
    <path d="M6 152H194V72H164Z" fill="#a9c8de" opacity=".5" />
    <rect x="4" y="40" width="162" height="110" rx="4" fill="#fff6e2" /><rect x="10" y="40" width="14" height="82" fill="#f0dcae" /><rect x="146" y="40" width="14" height="82" fill="#f0dcae" />
    <rect x="34" y="48" width="102" height="72" rx="4" fill="#8f1f35" />
    <g transform="rotate(-9 70 84)"><rect x="54" y="62" width="30" height="42" rx="4" fill="#fff" /><text x="69" y="92" fontSize="25" fill={RED} textAnchor="middle" className="sign">A</text></g>
    <g transform="rotate(9 100 84)"><rect x="86" y="62" width="30" height="42" rx="4" fill="#fff" /><text x="101" y="92" fontSize="25" fill="#1c2233" textAnchor="middle" className="sign">K</text></g>
    <rect x="4" y="118" width="162" height="32" fill={GREEN} /><text x="85" y="140" fontSize="16" fontWeight="700" fill="#fff" textAnchor="middle">Blackjack casino</text>
    <path d="M-8 42L85 -8L178 42Z" fill={GREEN} /><text x="85" y="34" fontSize="27" fill="#fff" textAnchor="middle" className="sign">21</text>
    <path d="M-14 45L82 -14Q85 -17 88 -14L184 45Q172 50 158 34L85 -3L14 36Q0 52 -14 45Z" fill={SNOW} />
    <path d="M0 152q16 -9 38 -5t48 1t48 -2t36 6z" fill={SNOW} />
  </svg>
);

export const Podium = ({ top }: { top: { name: string; team: string }[] }) => {
  const step = [{ x: 64, y: 12 }, { x: 2, y: 36 }, { x: 126, y: 50 }];
  return (
    <svg {...box(SPOTS.podium)}>
      <path d="M4 112H214V74H190Z" fill="#a9c8de" opacity=".5" />
      {step.map((s, i) => (
        <g key={i}>
          <rect x={s.x} y={s.y} width="62" height={110 - s.y} fill={i ? "#cfe3f1" : "#fff6e2"} />
          <rect x={s.x} y={s.y} width="62" height="8" fill={SNOW} />
          <text x={s.x + 31} y={s.y + 30} fontSize="24" fill={NAVY} textAnchor="middle" className="sign">{i + 1}</text>
        </g>
      ))}
      <rect x="-4" y="88" width="198" height="24" rx="4" fill={NAVY} /><text x="95" y="105" fontSize="14" fontWeight="700" fill="#fff" textAnchor="middle">{top.length > 1 ? `${top[0].name} leads` : "Standings"}</text>
    </svg>
  );
};

export const Fire = () => (
  <svg className="building" width="100" height="100" viewBox="-50 -70 100 100" style={{ left: FIRE.x - 50, top: FIRE.y - 70, zIndex: FIRE.y + 14 }} aria-hidden="true">
    <ellipse cx="0" cy="8" rx="46" ry="15" fill="#c9a98a" opacity=".5" />
    {n(9).map((i) => <ellipse key={i} cx={Math.cos(i * 0.7) * 34} cy={8 + Math.sin(i * 0.7) * 11} rx="8" ry="6" fill={i % 2 ? "#8d99ab" : "#a4b0c1"} />)}
    <path d="M-18 10L20 -2M-18 -2L20 10" stroke="#6b4327" strokeWidth="8" strokeLinecap="round" />
    <path className="flame" d="M0 -52Q25 -22 16 0Q0 10 -16 0Q-25 -18 -10 -28Q-10 -42 0 -52Z" fill="#ff7a1a" /><path className="flame late" d="M1 -26Q12 -12 8 0Q0 5 -8 0Q-10 -12 1 -26Z" fill="#ffe04a" />
  </svg>
);
export const Trees = () => (
  <svg className="building" width="150" height="150" viewBox="0 0 150 150" style={{ left: 400, top: 868, zIndex: 1004 }} aria-hidden="true"><Fir x={96} y={110} k={1.05} /><Fir x={58} y={136} k={0.9} /></svg>
);
