import { useRef } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

interface Props {
  value: number;
  min: number;
  max: number;
  color: string;
  label: string;
  disabled?: boolean;
  ghost?: number | null; // solution marker
  onChange: (v: number) => void;
  onActive?: () => void;
}

const H = 112;

// Integer vertical slider: drag / click, arrow keys, "0" or double click to reset.
export function VSlider({ value, min, max, color, label, disabled, ghost, onChange, onActive }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const yOf = (v: number) => ((max - v) / (max - min)) * (H - 8) + 4;
  const zero = clamp(0);

  const fromEvent = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const t = (e.clientY - r.top - 4) / (r.height - 8);
    return clamp(Math.round(max - t * (max - min)));
  };

  const set = (v: number) => {
    const c = clamp(v);
    if (c !== value) onChange(c);
  };

  const onKey = (e: KeyboardEvent) => {
    if (disabled) return;
    const k = e.key;
    let v: number | null = null;
    if (k === "ArrowUp" || k === "ArrowRight") v = value + 1;
    else if (k === "ArrowDown" || k === "ArrowLeft") v = value - 1;
    else if (k === "PageUp") v = value + 3;
    else if (k === "PageDown") v = value - 3;
    else if (k === "Home") v = min;
    else if (k === "End") v = max;
    else if (k === "0" || k === "Delete" || k === "Backspace") v = zero;
    if (v === null) return;
    e.preventDefault();
    set(v);
  };

  const y = yOf(value), y0 = yOf(zero);

  return (
    <div
      ref={ref}
      className="vs"
      style={{ "--c": color } as CSSProperties}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled || undefined}
      title={label}
      onFocus={onActive}
      onKeyDown={onKey}
      onDoubleClick={() => !disabled && set(zero)}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        onActive?.();
        set(fromEvent(e));
      }}
      onPointerMove={(e) => dragging.current && set(fromEvent(e))}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {/* zero line */}
      <div style={{ position: "absolute", left: 0, right: 0, top: y0 - 0.5, height: 1, background: "#b9b8b0" }} />
      {/* bar from zero to value */}
      <div
        style={{
          position: "absolute",
          left: 7,
          width: 6,
          top: Math.min(y, y0),
          height: Math.abs(y - y0),
          background: color,
          opacity: 0.45,
        }}
      />
      {/* solution marker */}
      {ghost != null && (
        <div
          style={{
            position: "absolute",
            left: -2,
            right: -2,
            top: yOf(ghost) - 1.5,
            height: 3,
            background: "#16181d",
            borderRadius: 2,
          }}
        />
      )}
      {/* thumb */}
      <div
        style={{
          position: "absolute",
          left: 1,
          right: 1,
          top: y - 4,
          height: 8,
          background: color,
          borderRadius: 2,
          boxShadow: "0 0 0 1px #fff",
        }}
      />
    </div>
  );
}
