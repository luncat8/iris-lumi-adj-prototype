import { N, R1, R2, R3, emptyParams, evaluate, w1, w2, type Params } from "./model";
import { between, mulberry32, snapTo, type RNG } from "./rng";

export interface CheckResult {
  passable: boolean; // можно ли совпасть этим набором настроек
  bestMaxAbs: number; // минимальное max|1я| по всем попыткам
  atX: number;
  attempts: number;
}
export interface Checks {
  only1: CheckResult;
  only12: CheckResult;
  only13: CheckResult;
  solutionMaxAbs: number;
  solutionStops: number;
}
export interface Puzzle {
  seed: number;
  attempts: number;
  degraded: boolean; // не удалось гарантировать, что без 3й не пройти
  initial: number[];
  target: number[];
  solution: Params;
  checks: Checks;
}

const clean = (v: number) => Math.round(v * 1000) / 1000;

function maxAbs(a: number[]) {
  let m = 0;
  let at = 0;
  for (let i = 0; i < a.length; i++) {
    const b = Math.abs(a[i]);
    if (b > m) {
      m = b;
      at = i;
    }
  }
  return { m, at };
}

function randomInitial(r: RNG): number[] {
  const a1 = between(r, 1.6, 3);
  const f1 = between(r, 0.3, 0.6);
  const p1 = between(r, 0, Math.PI * 2);
  const a2 = between(r, 0.8, 1.6);
  const f2 = between(r, 0.8, 1.3);
  const p2 = between(r, 0, Math.PI * 2);
  const a3 = between(r, 0.3, 0.7);
  const f3 = between(r, 1.5, 2.2);
  const p3 = between(r, 0, Math.PI * 2);
  const trend = between(r, -0.3, 0.3);
  return Array.from(
    { length: N },
    (_, x) => clean(a1 * Math.sin(f1 * x + p1) + a2 * Math.cos(f2 * x + p2) + a3 * Math.sin(f3 * x + p3) + trend * x),
  );
}

/**
 * Решение = фаза «убегания» + случайная фаза.
 * В фазе убегания цель уходит от начальной на a за точку, удерживаемую 3й: сдвиг a, 2a, 3a…
 * Это быстрее, чем дотягиваются 1я (≈9·(1+w1(1)+w1(2)) ≈ 16.7 к x=2) и 1я+2я (≈19),
 * поэтому такие цели нельзя совместить без 3й — структурно, а не по удаче.
 */
function randomSolution(r: RNG): Params {
  const p = emptyParams();
  const dir = r() < 0.5 ? -1 : 1;
  const L = 3 + Math.floor(r() * 3); // 3..5 импульсов с удержанием
  const aMax = L === 3 ? 9 : L === 4 ? 8 : 7.5;
  const a = between(r, 7, aMax);
  let sign = dir;
  for (let j = 0; j < N; j++) {
    if (j < L) {
      p.v1[j] = snapTo(dir * a, R1.step);
      p.s[j] = 1;
      p.v2[j] = r() < 0.5 ? 0 : snapTo(between(r, -2, 2), R2.step);
      continue;
    }
    if (r() > 0.4) sign = -sign;
    p.v1[j] = r() < 0.25 ? 0 : snapTo(sign * between(r, 1, 6), R1.step);
    p.v2[j] = r() < 0.45 ? 0 : snapTo(between(r, -2.5, 2.5), R2.step);
    p.s[j] = r() < 0.35 ? 0 : snapTo(between(r, 0.4, 1), R3.step);
  }
  return p;
}

/**
 * При заданных 2й и 3й единственный способ совместить все точки — 1я определяется
 * треугольной системой (в своей точке 1я действует 1:1). Возвращает нужные v1.
 */
export function greedyV1(target: number[], initial: number[], p: Params): number[] {
  const v1 = new Array<number>(N).fill(0);
  const shift = new Array<number>(N).fill(0);
  for (let i = 0; i < N; i++) {
    const a2 = p.v2[i];
    if (a2 !== 0) for (let x = i; x < N; x++) shift[x] += a2 * w2(x - i);
    const need = target[i] - initial[i] - shift[i];
    v1[i] = need;
    for (let x = i; x < N; x++) shift[x] += need * w1(x - i);
    const s = p.s[i];
    if (s > 0) {
      const hold = shift[i];
      for (let x = i + 1; x < N; x++) shift[x] = (1 - s) * shift[x] + s * hold;
    }
  }
  return v1;
}

const LIMIT = R1.max + 1e-9;
const MARGIN = 1; // требуемый запас: max|1я| >= 10, чтобы «не проходит» было надёжным
const mk = (m: number, at: number, attempts: number): CheckResult => ({
  passable: m <= LIMIT,
  bestMaxAbs: m,
  atX: at,
  attempts,
});

/** Только 1я: решение единственно → проверка точная. */
function checkOnly1(target: number[], initial: number[]): CheckResult {
  const { m, at } = maxAbs(greedyV1(target, initial, emptyParams()));
  return mk(m, at, 1);
}

/** Минимизируем max|1я| по вектору v2 (s = 0): старт из решения/нуля + случайные рестарты + покоординатный спуск. */
function checkOnly12(target: number[], initial: number[], solution: Params, r: RNG): CheckResult {
  let best = checkOnly1(target, initial);
  let attempts = 1;
  const consider = (p: Params) => {
    const { m, at } = maxAbs(greedyV1(target, initial, p));
    attempts++;
    if (m < best.bestMaxAbs) best = mk(m, at, 0);
  };
  const pSol = emptyParams();
  pSol.v2 = [...solution.v2];
  consider(pSol);

  const RESTARTS = 10;
  const SWEEPS = 3;
  const STEP = 0.5;
  for (let k = 0; k < RESTARTS; k++) {
    const p = emptyParams();
    if (k > 0) p.v2 = p.v2.map(() => snapTo(between(r, R2.min, R2.max), STEP));
    for (let sw = 0; sw < SWEEPS; sw++) {
      for (let j = 0; j < N; j++) {
        let bestVal = p.v2[j];
        let bestM = Infinity;
        for (let v = R2.min; v <= R2.max + 1e-9; v += STEP) {
          p.v2[j] = snapTo(v, STEP);
          const { m } = maxAbs(greedyV1(target, initial, p));
          if (m < bestM) {
            bestM = m;
            bestVal = p.v2[j];
          }
        }
        p.v2[j] = bestVal;
      }
      consider(p);
    }
  }
  best.attempts = attempts;
  return best;
}

/** Для справки: 1я + 3я (перебор паттернов s). */
function checkOnly13(target: number[], initial: number[], r: RNG): CheckResult {
  let best = checkOnly1(target, initial);
  let attempts = 1;
  const consider = (p: Params) => {
    const { m, at } = maxAbs(greedyV1(target, initial, p));
    attempts++;
    if (m < best.bestMaxAbs) best = mk(m, at, 0);
  };
  const full = emptyParams();
  full.s = full.s.map(() => 1);
  consider(full);
  const half = emptyParams();
  half.s = half.s.map(() => 0.5);
  consider(half);
  const opts = [0, 0.5, 1];
  for (let k = 0; k < 80; k++) {
    const p = emptyParams();
    p.s = p.s.map(() => opts[Math.floor(r() * 3)]);
    consider(p);
  }
  best.attempts = attempts;
  return best;
}

export function generatePuzzle(seed: number): Puzzle {
  const r = mulberry32(seed);
  const MAX_ATTEMPTS = 40;
  const MAX_DEV = 42;
  const holder: { p: Puzzle | null; margin: number } = { p: null, margin: -Infinity };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const initial = randomInitial(r);
    const sol = randomSolution(r);
    const curve = evaluate(sol, initial);
    const maxDev = maxAbs(curve.result.map((v, i) => v - initial[i])).m;
    if (maxDev > MAX_DEV) continue;

    const target = curve.result.map(clean);
    const only1 = checkOnly1(target, initial);
    if (only1.bestMaxAbs < R1.max + MARGIN) continue; // дешёвая точная проверка отсекает раньше дорогой
    const only12 = checkOnly12(target, initial, sol, r);
    if (only12.bestMaxAbs < R1.max + MARGIN) continue;
    const only13 = checkOnly13(target, initial, r);
    return {
      seed,
      attempts: attempt,
      degraded: false,
      initial,
      target,
      solution: sol,
      checks: {
        only1,
        only12,
        only13,
        solutionMaxAbs: maxAbs(sol.v1).m,
        solutionStops: sol.s.filter((v) => v > 0).length,
      },
    };
  }

  // Запасной вариант: берём лучшую из попыток (с пометкой).
  for (let attempt = 0; attempt < 40; attempt++) {
    const initial = randomInitial(r);
    const sol = randomSolution(r);
    const target = evaluate(sol, initial).result.map(clean);
    const only1 = checkOnly1(target, initial);
    const margin = only1.bestMaxAbs - R1.max;
    if (margin > holder.margin) {
      const only12 = checkOnly12(target, initial, sol, r);
      holder.margin = Math.min(margin, only12.bestMaxAbs - R1.max);
      holder.p = {
        seed,
        attempts: MAX_ATTEMPTS + attempt,
        degraded: true,
        initial,
        target,
        solution: sol,
        checks: { only1, only12, only13: checkOnly13(target, initial, r), solutionMaxAbs: maxAbs(sol.v1).m, solutionStops: sol.s.filter((v) => v > 0).length },
      };
    }
  }
  if (holder.p) return holder.p;

  const initial = randomInitial(r);
  const solution = randomSolution(r);
  const target = evaluate(solution, initial).result.map(clean);
  return {
    seed,
    attempts: MAX_ATTEMPTS * 2,
    degraded: true,
    initial,
    target,
    solution,
    checks: {
      only1: checkOnly1(target, initial),
      only12: checkOnly12(target, initial, solution, r),
      only13: checkOnly13(target, initial, r),
      solutionMaxAbs: maxAbs(solution.v1).m,
      solutionStops: solution.s.filter((v) => v > 0).length,
    },
  };
}
