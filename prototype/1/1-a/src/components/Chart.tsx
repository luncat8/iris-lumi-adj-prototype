import { N, TYPE_COLORS, devColor, fmtSigned, niceTicks } from "../game/model";

export const CHART_W = 960;
export const CHART_H = 380;
export const ML = 52;
export const MR = 20;
export const MT = 24;
export const MB = 36;
export const PLOT_W = CHART_W - ML - MR;
export const CELL_W = PLOT_W / N;
export const xAt = (i: number) => ML + (i + 0.5) * CELL_W;
/** Поля в процентах — чтобы сетка слайдеров совпадала с графиком при любой ширине. */
export const padL = `${(ML / CHART_W) * 100}%`;
export const padR = `${(MR / CHART_W) * 100}%`;

interface Props {
  initial: number[];
  target: number[];
  result: number[];
  v1: number[];
  s: number[];
  showInitial: boolean;
  showTarget: boolean;
  showResult: boolean;
  selectedX: number;
  hoverX: number | null;
  onHover: (x: number | null) => void;
  onSelect: (x: number) => void;
}

export function Chart(p: Props) {
  const all = [...p.initial, ...p.target, ...p.result];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 6) {
    const c = (hi + lo) / 2;
    lo = c - 3;
    hi = c + 3;
  }
  const pad = (hi - lo) * 0.1;
  lo -= pad;
  hi += pad;
  const plotH = CHART_H - MT - MB;
  const yAt = (v: number) => MT + ((hi - v) / (hi - lo)) * plotH;
  const ticks = niceTicks(lo, hi, 6);
  const pts = (arr: number[]) => arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const delta = p.target.map((t, i) => t - p.result[i]);
  const band = (i: number) => xAt(i) - CELL_W / 2;

  let tipY = 0;
  if (p.hoverX !== null) {
    tipY = yAt(p.result[p.hoverX]) - 14;
    if (tipY - 22 < MT) tipY = yAt(p.result[p.hoverX]) + 34;
  }

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="block h-auto w-full" style={{ fontFamily: "inherit" }}>
      <defs>
        <marker id="arrow-imp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={TYPE_COLORS.v1} />
        </marker>
      </defs>

      {/* выбранная / наведённая колонка */}
      <rect x={band(p.selectedX)} y={MT} width={CELL_W} height={plotH} fill="#1f2937" opacity={0.06} />
      {p.hoverX !== null && p.hoverX !== p.selectedX && (
        <rect x={band(p.hoverX)} y={MT} width={CELL_W} height={plotH} fill="#1f2937" opacity={0.035} />
      )}

      {/* сетка */}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={ML} x2={CHART_W - MR} y1={yAt(t)} y2={yAt(t)} stroke={t === 0 ? "#9ca3af" : "#e5e2da"} strokeWidth={t === 0 ? 1.25 : 1} />
          <text x={ML - 8} y={yAt(t) + 4} textAnchor="end" fontSize={12} fill="#6b7280" className="tnum">
            {t}
          </text>
        </g>
      ))}

      {/* линии-указатели стабилизации */}
      {p.s.map((sv, i) => sv > 0 && (
        <line key={`s${i}`} x1={xAt(i)} x2={xAt(i)} y1={MT} y2={CHART_H - MB} stroke={TYPE_COLORS.s} strokeDasharray="3 4" opacity={0.15 + 0.4 * sv} />
      ))}

      {p.showInitial && (
        <polyline points={pts(p.initial)} fill="none" stroke="#9ca3af" strokeWidth={1.5} strokeDasharray="6 5" strokeLinejoin="round" />
      )}

      {p.showTarget && (
        <g>
          <polyline points={pts(p.target)} fill="none" stroke="#111827" strokeWidth={2} strokeLinejoin="round" />
          {p.target.map((t, i) => (
            <circle key={i} cx={xAt(i)} cy={yAt(t)} r={3.5} fill="#fff" stroke="#111827" strokeWidth={1.5} />
          ))}
        </g>
      )}

      {p.showResult && (
        <g>
          <polyline points={pts(p.result)} fill="none" stroke="#475569" strokeWidth={2.5} strokeLinejoin="round" />
          {/* стрелки импульсов (1я) в точках */}
          {p.v1.map((v, i) => Math.abs(v) >= 0.05 && (
            <line key={`a${i}`} x1={xAt(i)} x2={xAt(i)} y1={yAt(p.result[i] - v)} y2={yAt(p.result[i])} stroke={TYPE_COLORS.v1} strokeWidth={2} markerEnd="url(#arrow-imp)" opacity={0.9} />
          ))}
          {/* отклонения: результат → цель */}
          {p.result.map((r, i) => Math.abs(delta[i]) >= 0.05 && (
            <g key={`e${i}`}>
              <line x1={xAt(i)} x2={xAt(i)} y1={yAt(r)} y2={yAt(p.target[i])} stroke={devColor(delta[i])} strokeWidth={3} strokeLinecap="round" opacity={0.85} />
              <line x1={xAt(i) - 5} x2={xAt(i) + 5} y1={yAt(p.target[i])} y2={yAt(p.target[i])} stroke={devColor(delta[i])} strokeWidth={2} />
            </g>
          ))}
          {p.result.map((r, i) => (
            <circle key={`p${i}`} cx={xAt(i)} cy={yAt(r)} r={p.hoverX === i || p.selectedX === i ? 7 : 6} fill={devColor(delta[i])} stroke="#fff" strokeWidth={1.5} />
          ))}
        </g>
      )}

      {/* маркеры стабилизации (3я) */}
      {p.s.map((sv, i) => sv > 0 && (
        <polygon key={`m${i}`} points={`${xAt(i)},${CHART_H - MB - 12} ${xAt(i) - 6},${CHART_H - MB - 2} ${xAt(i) + 6},${CHART_H - MB - 2}`} fill={TYPE_COLORS.s} opacity={0.35 + 0.65 * sv} />
      ))}

      {/* подписи x */}
      {Array.from({ length: N }, (_, i) => (
        <text key={i} x={xAt(i)} y={CHART_H - MB + 18} textAnchor="middle" fontSize={12} fill={i === p.selectedX ? "#1f2937" : "#6b7280"} fontWeight={i === p.selectedX ? 600 : 400}>
          {i}
        </text>
      ))}

      {/* зоны наведения */}
      {Array.from({ length: N }, (_, i) => (
        <circle key={`h${i}`} cx={xAt(i)} cy={yAt(p.result[i])} r={16} fill="transparent" style={{ cursor: "pointer" }} onMouseEnter={() => p.onHover(i)} onMouseLeave={() => p.onHover(null)} onClick={() => p.onSelect(i)} />
      ))}

      {/* подсказка Δ */}
      {p.hoverX !== null && (
        <g transform={`translate(${xAt(p.hoverX)},${tipY})`} pointerEvents="none">
          <rect x={-36} y={-20} width={72} height={20} rx={5} fill="#fff" stroke="#e5e2da" />
          <text x={0} y={-6} textAnchor="middle" fontSize={12} fontWeight={600} fill={devColor(delta[p.hoverX])} className="tnum">
            Δ {fmtSigned(delta[p.hoverX])}
          </text>
        </g>
      )}
    </svg>
  );
}
