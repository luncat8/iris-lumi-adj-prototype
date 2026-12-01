// ─── Модель кривой ────────────────────────────────────────────────────────────
// Точки x = 0..N-1. Каждая настройка действует только в будущее (x >= точки).
// Результат = начальная + сумма вкладов, где вклад точки j:
//   1я: v1·w1(x-j)            — полный эффект в точке, спад ~10x за 3 шага, хвост 10%
//   2я: v2·w2(x-j)            — в точке 0, дальше тренд 0.05·d + растущие колебания
//   3я: s·фиксация накопленного сдвига со следующей точки (см. evaluate)

export const N = 12;
export const TOL = 0.15; // |цель - результат| <= TOL → точка совпала

export interface Range {
  min: number;
  max: number;
  step: number;
}
export const R1: Range = { min: -9, max: 9, step: 0.1 };
export const R2: Range = { min: -3, max: 3, step: 0.1 };
export const R3: Range = { min: 0, max: 1, step: 0.1 };

export const TYPE_COLORS = { v1: "#e07a1f", v2: "#3b6fb6", s: "#c2417a" } as const;
export const TYPE_NAMES = { v1: "1я · Импульс", v2: "2я · Волна", s: "3я · Стабилизатор" } as const;
/** Те же цвета, затемнённые до контраста 4.5:1 — для текста на белом. */
export const TYPE_TEXT = { v1: "#b8570a", v2: "#3b6fb6", s: "#c2417a" } as const;

export interface Params {
  v1: number[];
  v2: number[];
  s: number[];
}

export const emptyParams = (): Params => ({
  v1: new Array<number>(N).fill(0),
  v2: new Array<number>(N).fill(0),
  s: new Array<number>(N).fill(0),
});

/** Ядро 1й настройки: w1(0)=1, к d=3 падает до ~0.11, далее асимптота 0.1. */
export function w1(d: number): number {
  return 0.1 + 0.9 * Math.exp(-(d * d) / 1.96);
}

/** Ядро 2й настройки: начинается со следующей точки; тренд + колебания с растущей амплитудой. */
export function w2(d: number): number {
  if (d <= 0) return 0;
  return 0.05 * d + 0.3 * Math.sin(1.1 * d) * Math.sqrt(d);
}

export interface Curve {
  c1: number[]; // вклад 1й (сырой)
  c2: number[]; // вклад 2й (сырой)
  c3: number[]; // что добавила стабилизация (shift - c1 - c2)
  shift: number[]; // полный сдвиг относительно начальной
  result: number[]; // начальная + shift
}

export function evaluate(p: Params, initial: number[]): Curve {
  const c1 = new Array<number>(N).fill(0);
  const c2 = new Array<number>(N).fill(0);
  const shift = new Array<number>(N).fill(0);
  for (let j = 0; j < N; j++) {
    const a1 = p.v1[j];
    const a2 = p.v2[j];
    for (let x = j; x < N; x++) {
      const d = x - j;
      if (a1 !== 0) {
        const v = a1 * w1(d);
        c1[x] += v;
        shift[x] += v;
      }
      if (a2 !== 0) {
        const v = a2 * w2(d);
        c2[x] += v;
        shift[x] += v;
      }
    }
    // 3я: фиксируем накопленный сдвиг (всё, что настроено до точки j включительно)
    const s = p.s[j];
    if (s > 0) {
      const hold = shift[j];
      for (let x = j + 1; x < N; x++) shift[x] = (1 - s) * shift[x] + s * hold;
    }
  }
  const c3 = shift.map((v, x) => v - c1[x] - c2[x]);
  const result = shift.map((v, x) => initial[x] + v);
  return { c1, c2, c3, shift, result };
}

/** Цвет отклонения: зелёный (совпало) → жёлтый → красный. */
export function devColor(delta: number): string {
  const t = Math.min(1, Math.max(0, (Math.abs(delta) - TOL) / (8 - TOL)));
  return `hsl(${Math.round(145 - 145 * t)} 68% 40%)`;
}

export const isMatch = (delta: number) => Math.abs(delta) <= TOL;

export function niceTicks(lo: number, hi: number, target = 5): number[] {
  const span = hi - lo || 1;
  const rawStep = span / target;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Number(t.toFixed(6)));
  return ticks;
}

export const fmtSigned = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}`;

export function fmtPlain(v: number): string {
  const r = Math.round(v * 10) / 10;
  return r < 0 ? `−${Math.abs(r).toFixed(1)}` : r.toFixed(1);
}
