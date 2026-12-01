import { useMemo } from "react";
import { CFG } from "../game/model";
import type { Level, Sim } from "../game/model";

export const DX_MIN = 12; // px per x step
export const DX_MAX = 20;
export const PADL = 46;
export const PADR = 20;
const TOP = 8, H1 = 280, GAP = 26, H2 = 150, BOTTOM = 20;

export const chartWidth = (N: number, dx: number) => PADL + (N - 1) * dx + PADR;
// stretch to the available width, but never tighter than DX_MIN (then the block scrolls sideways)
export const fitDx = (N: number, avail: number) => Math.max(DX_MIN, Math.min(DX_MAX, (avail - PADL - PADR) / (N - 1)));

export const COLORS = { e1: "#2563eb", e2: "#c026d3", e3: "#0891b2", target: "#16181d", base: "#8f8e87" };

// colour code for the distance from the optimum
export function diffColor(d: number): string {
  const ad = Math.abs(d);
  if (ad < CFG.TOL) return "hsl(150, 70%, 34%)";
  const t = Math.min(1, Math.sqrt(ad / 3));
  return `hsl(${Math.round(80 - 80 * t)}, 85%, ${Math.round(45 - 3 * t)}%)`;
}

function ticks(lo: number, hi: number, want: number): number[] {
  const raw = (hi - lo) / want;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  const step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export interface Vis {
  base: boolean;
  e1: boolean;
  e2: boolean;
  e3: boolean;
  d: boolean;
}

interface Props {
  level: Level;
  sim: Sim;
  vis: Vis;
  activeK: number | null;
  dx: number;
}

export function Chart({ level, sim, vis, activeK, dx }: Props) {
  const { N, K, base, target, gStar, solSim } = level;
  const W = chartWidth(N, dx);
  const xOf = (n: number) => PADL + n * dx;
  const top2 = TOP + H1 + GAP;
  const H = top2 + H2 + BOTTOM;

  // scales depend on the level only, so nothing jumps while sliders move
  const sc = useMemo(() => {
    let lo = Infinity, hi = -Infinity, m = 3;
    for (let n = 0; n < N; n++) {
      lo = Math.min(lo, base[n], target[n]);
      hi = Math.max(hi, base[n], target[n]);
      m = Math.max(m, Math.abs(gStar[n]), Math.abs(solSim.e1[n]));
    }
    const pad = Math.max(1, (hi - lo) * 0.12);
    return { lo: lo - pad, hi: hi + pad, m: m * 1.3 };
  }, [N, base, target, gStar, solSim]);

  const cl = (y: number) => Math.max(-600, Math.min(1600, y));
  const y1 = (v: number) => cl(TOP + ((sc.hi - v) / (sc.hi - sc.lo)) * H1);
  const y2 = (v: number) => cl(top2 + H2 / 2 - (v / sc.m) * (H2 / 2));
  const line = (arr: number[], yf: (v: number) => number) =>
    arr.map((v, n) => `${xOf(n)},${yf(v).toFixed(1)}`).join(" ");

  const cur = sim.g.map((g, n) => base[n] + g);
  const diff = sim.g.map((g, n) => g - gStar[n]);
  const idx = Array.from({ length: N }, (_, n) => n);
  const xr = W - PADR;

  return (
    <svg width={W} height={H} style={{ display: "block" }} role="img" aria-label="Кривые: цель, текущий результат и вклады настроек">
      <defs>
        <clipPath id="clip1">
          <rect x={PADL - 6} y={TOP} width={xr - PADL + 12} height={H1} />
        </clipPath>
        <clipPath id="clip2">
          <rect x={PADL - 6} y={top2} width={xr - PADL + 12} height={H2} />
        </clipPath>
      </defs>

      <rect x={PADL - 6} y={TOP} width={xr - PADL + 12} height={H1} fill="#fff" stroke="#dddcd5" />
      <rect x={PADL - 6} y={top2} width={xr - PADL + 12} height={H2} fill="#fff" stroke="#dddcd5" />

      {/* a setting only changes what is to the right of its point */}
      {activeK !== null && activeK < K && (
        <g>
          <rect x={xOf(activeK * CFG.S)} y={TOP} width={xr + 6 - xOf(activeK * CFG.S)} height={H1} fill="#16181d" opacity={0.045} />
          <rect x={xOf(activeK * CFG.S)} y={top2} width={xr + 6 - xOf(activeK * CFG.S)} height={H2} fill="#16181d" opacity={0.045} />
        </g>
      )}

      {/* y grid */}
      <g fontSize={10} fill="#6b6a65" className="num">
        {ticks(sc.lo, sc.hi, 6).map((v) => (
          <g key={"a" + v}>
            <line x1={PADL - 6} x2={xr + 6} y1={y1(v)} y2={y1(v)} stroke="#efeee8" />
            <text x={PADL - 10} y={y1(v) + 3} textAnchor="end">{v}</text>
          </g>
        ))}
        {ticks(-sc.m, sc.m, 4).map((v) => (
          <g key={"b" + v}>
            <line x1={PADL - 6} x2={xr + 6} y1={y2(v)} y2={y2(v)} stroke={v === 0 ? "#b9b8b0" : "#efeee8"} />
            <text x={PADL - 10} y={y2(v) + 3} textAnchor="end">{v}</text>
          </g>
        ))}
      </g>

      {/* adjustment points */}
      <g fontSize={10} fill="#6b6a65" className="num">
        {Array.from({ length: K }, (_, k) => {
          const x = xOf(k * CFG.S), on = k === activeK;
          return (
            <g key={k}>
              <line x1={x} x2={x} y1={TOP} y2={TOP + H1} stroke={on ? "#16181d" : "#dddcd5"} strokeDasharray={on ? undefined : "2 3"} />
              <line x1={x} x2={x} y1={top2} y2={top2 + H2} stroke={on ? "#16181d" : "#dddcd5"} strokeDasharray={on ? undefined : "2 3"} />
              <text x={x} y={top2 + H2 + 13} textAnchor="middle" fill={on ? "#16181d" : undefined} fontWeight={on ? 700 : 400}>
                {k * CFG.S}
              </text>
            </g>
          );
        })}
      </g>

      <text x={PADL} y={TOP + 14} fontSize={11} fill="#6b6a65">результат и цель</text>
      <text x={PADL} y={top2 + 14} fontSize={11} fill="#6b6a65">вклады настроек и Δ = результат − цель</text>

      {/* main panel */}
      <g clipPath="url(#clip1)">
        {idx.slice(0, -1).map((n) => (
          <polygon
            key={n}
            points={`${xOf(n)},${y1(cur[n])} ${xOf(n + 1)},${y1(cur[n + 1])} ${xOf(n + 1)},${y1(target[n + 1])} ${xOf(n)},${y1(target[n])}`}
            fill={diffColor(Math.max(Math.abs(diff[n]), Math.abs(diff[n + 1])))}
            opacity={0.2}
          />
        ))}
        {vis.base && <polyline points={line(base, y1)} fill="none" stroke={COLORS.base} strokeWidth={1} strokeDasharray="4 3" />}
        <polyline points={line(target, y1)} fill="none" stroke={COLORS.target} strokeWidth={1.4} />
        {idx.slice(0, -1).map((n) => (
          <line
            key={n}
            x1={xOf(n)}
            y1={y1(cur[n])}
            x2={xOf(n + 1)}
            y2={y1(cur[n + 1])}
            stroke={diffColor(Math.max(Math.abs(diff[n]), Math.abs(diff[n + 1])))}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
        ))}
        {idx.map((n) => (
          <circle key={n} cx={xOf(n)} cy={y1(cur[n])} r={n % CFG.S === 0 ? 3.8 : 2.2} fill={diffColor(diff[n])} stroke="#fff" strokeWidth={n % CFG.S === 0 ? 1.2 : 0} />
        ))}
      </g>

      {/* contributions */}
      <g clipPath="url(#clip2)">
        {vis.d &&
          idx.map((n) => {
            const a = y2(0), b = y2(diff[n]);
            return <rect key={n} x={xOf(n) - 2.5} width={5} y={Math.min(a, b)} height={Math.max(1, Math.abs(a - b))} fill={diffColor(diff[n])} opacity={0.75} />;
          })}
        {vis.e1 && <polyline points={line(sim.e1, y2)} fill="none" stroke={COLORS.e1} strokeWidth={1.5} />}
        {vis.e2 && <polyline points={line(sim.e2, y2)} fill="none" stroke={COLORS.e2} strokeWidth={1.5} />}
        {vis.e3 && <polyline points={line(sim.e3, y2)} fill="none" stroke={COLORS.e3} strokeWidth={1.5} />}
      </g>
    </svg>
  );
}
