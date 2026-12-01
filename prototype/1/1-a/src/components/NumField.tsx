import { useEffect, useState } from "react";
import { snapTo } from "../game/rng";
import type { Range } from "../game/model";

interface Props {
  label: string;
  color: string;
  value: number;
  range: Range;
  onChange: (v: number) => void;
  onCommit: () => void;
}

/** Числовое поле с локальным текстом (не ломает ввод «1.» / «-»). */
export function NumField({ label, color, value, range, onChange, onCommit }: Props) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => {
    if (parseFloat(txt) !== value) setTxt(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const clamp = (v: number) => Math.min(range.max, Math.max(range.min, v));

  return (
    <label className="flex items-center justify-between gap-2 text-[13px]">
      <span className="flex items-center gap-1.5 text-[#374151]">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
        {label}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={range.step}
        min={range.min}
        max={range.max}
        value={txt}
        onChange={(e) => {
          setTxt(e.target.value);
          const v = parseFloat(e.target.value);
          if (Number.isFinite(v)) onChange(snapTo(clamp(v), range.step));
        }}
        onBlur={(e) => {
          const v = parseFloat(e.target.value);
          const final = Number.isFinite(v) ? snapTo(clamp(v), range.step) : value;
          onChange(final);
          setTxt(String(final));
          onCommit();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="tnum w-[84px] rounded-md border border-[var(--line)] bg-white px-2 py-1 text-right text-[13px] text-[#1f2937] focus:border-[#1f2937] focus:outline-none"
      />
    </label>
  );
}
