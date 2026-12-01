import { N, R1, R2, R3, TYPE_COLORS, TYPE_NAMES, devColor, fmtPlain, fmtSigned, isMatch, type Params } from "../game/model";
import { padL, padR } from "./Chart";
import { VSlider } from "./VSlider";
import { cn } from "../utils/cn";

type Key = keyof Params;

interface Props {
  params: Params;
  delta: number[];
  selectedX: number;
  hoverX: number | null;
  onChange: (key: Key, i: number, v: number) => void;
  onCommit: () => void;
  onSelect: (i: number) => void;
  onHover: (x: number | null) => void;
}

function ValueRow({ color, text }: { color: string; text: string }) {
  return (
    <div className="tnum flex items-center gap-1 leading-4 text-[#374151]">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
      <span className="w-9">{text}</span>
    </div>
  );
}

/** Сетка слайдеров под точками: колонка = точка, 3 вертикальных слайдера. */
export function SliderGrid({ params, delta, selectedX, hoverX, onChange, onCommit, onSelect, onHover }: Props) {
  return (
    <div className="grid" style={{ paddingLeft: padL, paddingRight: padR, gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
      {Array.from({ length: N }, (_, i) => {
        const ok = isMatch(delta[i]);
        return (
          <div
            key={i}
            onMouseEnter={() => onHover(i)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(i)}
            className={cn(
              "flex cursor-pointer flex-col items-center gap-2 rounded-lg py-2 transition-colors",
              i === selectedX && "bg-[#1f2937]/[0.06]",
              i !== selectedX && hoverX === i && "bg-[#1f2937]/[0.035]",
            )}
          >
            <div className="text-[12px] leading-none text-[#6b7280]">x={i}</div>
            <div
              className={cn("tnum text-[13px] font-semibold leading-none", ok && "text-[#16a34a]")}
              style={ok ? undefined : { color: devColor(delta[i]) }}
              title="Δ = цель − результат"
            >
              {ok ? "✓" : fmtSigned(delta[i])}
            </div>
            <div className="flex items-start gap-1">
              <VSlider label={`${TYPE_NAMES.v1}, x=${i}`} value={params.v1[i]} {...R1} color={TYPE_COLORS.v1} onChange={(v) => onChange("v1", i, v)} onCommit={onCommit} />
              <VSlider label={`${TYPE_NAMES.v2}, x=${i}`} value={params.v2[i]} {...R2} color={TYPE_COLORS.v2} onChange={(v) => onChange("v2", i, v)} onCommit={onCommit} />
              <VSlider label={`${TYPE_NAMES.s}, x=${i}`} value={params.s[i]} {...R3} color={TYPE_COLORS.s} onChange={(v) => onChange("s", i, v)} onCommit={onCommit} />
            </div>
            <div className="flex flex-col">
              <ValueRow color={TYPE_COLORS.v1} text={fmtSigned(params.v1[i])} />
              <ValueRow color={TYPE_COLORS.v2} text={fmtSigned(params.v2[i])} />
              <ValueRow color={TYPE_COLORS.s} text={fmtPlain(params.s[i])} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
