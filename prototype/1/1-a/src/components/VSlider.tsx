import { useRef, type KeyboardEvent, type PointerEvent } from "react";

interface Props {
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  label: string;
  onChange: (v: number) => void;
  onCommit?: () => void;
}

const TRACK_H = 116;
const TRACK_W = 14;
const HANDLE = 18;

/** Вертикальный слайдер: перетаскивание, стрелки (точно), двойной клик — сброс. */
export function VSlider({ value, min, max, step, color, label, onChange, onCommit }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const bipolar = min < 0 && max > 0;

  const clampSnap = (v: number) => {
    const s = Math.round(v / step) * step;
    const r = Number(Math.min(max, Math.max(min, s)).toFixed(2));
    return r === 0 ? 0 : r;
  };
  const fromY = (clientY: number) => {
    const el = ref.current;
    if (!el) return value;
    const b = el.getBoundingClientRect();
    const f = 1 - (clientY - b.top) / b.height;
    return clampSnap(min + f * (max - min));
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onChange(fromY(e.clientY));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) onChange(fromY(e.clientY));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* уже отпущено */
    }
    onCommit?.();
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    let v: number | null = null;
    switch (e.key) {
      case "ArrowUp":
      case "ArrowRight":
        v = value + step;
        break;
      case "ArrowDown":
      case "ArrowLeft":
        v = value - step;
        break;
      case "PageUp":
        v = value + 1;
        break;
      case "PageDown":
        v = value - 1;
        break;
      case "Home":
        v = min;
        break;
      case "End":
        v = max;
        break;
      default:
        return;
    }
    e.preventDefault();
    onChange(clampSnap(v));
    onCommit?.();
  };

  const f = (value - min) / (max - min);
  const zeroF = bipolar ? (0 - min) / (max - min) : 0;
  const handleTop = (1 - f) * TRACK_H;
  const fillTop = (1 - Math.max(f, zeroF)) * TRACK_H;
  const fillH = Math.abs(f - zeroF) * TRACK_H;

  return (
    <div className="flex w-5 flex-col items-center">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        className="relative cursor-pointer touch-none select-none rounded-full bg-[#e7e5df] outline-none focus-visible:ring-2 focus-visible:ring-[#1f2937]/40 focus-visible:ring-offset-2"
        style={{ width: TRACK_W, height: TRACK_H }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onDoubleClick={() => {
          onChange(clampSnap(bipolar ? 0 : min));
          onCommit?.();
        }}
      >
        {bipolar && <div className="absolute left-0 right-0 h-px bg-[#1f2937]/35" style={{ top: (1 - zeroF) * TRACK_H }} />}
        <div className="absolute rounded-full" style={{ left: 3, right: 3, top: fillTop, height: fillH, background: color }} />
        <div
          className="absolute rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.3)]"
          style={{ width: HANDLE, height: HANDLE, left: (TRACK_W - HANDLE) / 2, top: handleTop - HANDLE / 2, background: color }}
        />
      </div>
    </div>
  );
}
