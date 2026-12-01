import { N, TYPE_COLORS, TYPE_NAMES, TYPE_TEXT } from "../game/model";
import { CHART_W, CELL_W, ML, MR, xAt } from "./Chart";

const H = 104;
const MT = 22;
const MB = 10;

interface Props {
  c1: number[];
  c2: number[];
  c3: number[];
  needed: number[];
  selectedX: number;
}

/** Три полосы: вклад каждой настройки (сдвиг относительно начальной). */
export function InfluenceStrips({ c1, c2, c3, needed, selectedX }: Props) {
  const series = [
    { key: "v1", name: TYPE_NAMES.v1, color: TYPE_COLORS.v1, text: TYPE_TEXT.v1, data: c1, desc: "толчок в точке → спад → хвост 10%" },
    { key: "v2", name: TYPE_NAMES.v2, color: TYPE_COLORS.v2, text: TYPE_TEXT.v2, data: c2, desc: "со следующей точки: тренд 0.05·d + растущие колебания" },
    { key: "s", name: TYPE_NAMES.s, color: TYPE_COLORS.s, text: TYPE_TEXT.s, data: c3, desc: "что добавила фиксация накопленного сдвига" },
  ];
  let M = 1;
  for (const v of [...c1, ...c2, ...c3, ...needed]) M = Math.max(M, Math.abs(v));
  M *= 1.1;
  const top = M / 1.1;
  const plotH = H - MT - MB;
  const yAt = (v: number) => MT + ((M - v) / (2 * M)) * plotH;
  const pts = (arr: number[]) => arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const mTxt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const right = CHART_W - MR;

  return (
    <div className="flex flex-col gap-2">
      {series.map((sr) => (
        <svg key={sr.key} viewBox={`0 0 ${CHART_W} ${H}`} className="block h-auto w-full" style={{ fontFamily: "inherit" }}>
          <rect x={xAt(selectedX) - CELL_W / 2} y={MT} width={CELL_W} height={plotH} fill="#1f2937" opacity={0.05} />
          <line x1={ML} x2={right} y1={yAt(top)} y2={yAt(top)} stroke="#ece9e1" strokeDasharray="2 4" />
          <line x1={ML} x2={right} y1={yAt(-top)} y2={yAt(-top)} stroke="#ece9e1" strokeDasharray="2 4" />
          <line x1={ML} x2={right} y1={yAt(0)} y2={yAt(0)} stroke="#c7c3b8" strokeWidth={1} />
          <text x={ML - 8} y={yAt(top) + 4} textAnchor="end" fontSize={12} fill="#6b7280" className="tnum">
            {mTxt(top)}
          </text>
          <text x={ML - 8} y={yAt(0) + 4} textAnchor="end" fontSize={12} fill="#6b7280" className="tnum">
            0
          </text>
          <text x={ML - 8} y={yAt(-top) + 4} textAnchor="end" fontSize={12} fill="#6b7280" className="tnum">
            −{mTxt(top)}
          </text>

          {/* требуемый суммарный сдвиг */}
          <polyline points={pts(needed)} fill="none" stroke="#9ca3af" strokeWidth={1.5} strokeDasharray="5 4" strokeLinejoin="round" />

          {/* вклад */}
          <polygon points={`${xAt(0)},${yAt(0)} ${pts(sr.data)} ${xAt(N - 1)},${yAt(0)}`} fill={sr.color} opacity={0.16} />
          <polyline points={pts(sr.data)} fill="none" stroke={sr.color} strokeWidth={2} strokeLinejoin="round" />
          {sr.data.map((v, i) => (
            <circle key={i} cx={xAt(i)} cy={yAt(v)} r={i === selectedX ? 4.5 : 3.5} fill={sr.color} stroke="#fff" strokeWidth={1.5} />
          ))}

          <text x={ML + 8} y={14} fontSize={12} fontWeight={600} fill={sr.text}>
            {sr.name}
          </text>
          <text x={ML + 150} y={14} fontSize={12} fill="#6b7280">
            {sr.desc}
          </text>
        </svg>
      ))}
    </div>
  );
}
