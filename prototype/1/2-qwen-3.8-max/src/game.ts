// ─── Прототип «калибровка кривой» ────────────────────────────────────────────
// Кривая считается каузально, слева направо: каждая настройка влияет только
// на будущее (с собственной точки или со следующей). Между точками ничего не
// интерполируем — просто соединяем.

export const N = 40;          // всего точек (кривая «длинная», рисуем окном)
export const WIN = 13;        // ширина видимого окна
export const UNLOCK2 = 5;     // 2nd доступна с этой точки
export const UNLOCK3 = 9;     // 3rd доступна с этой точки
export const TOL = 0.25;      // допуск |Δy| для «решено»

const SLOPE = 0.5;            // 2nd: наклон за шаг (+= dx*0.5)
const WAMP = 0.1;             // 2nd: амплитуда расходящихся биений (растёт ~d)
const WFRQ = 0.9;             // 2nd: частота биений, рад/шаг
const K1DECAY = Math.log(10) / 3; // 1st: спад в 10 раз за 3 шага
const BETA_K = 0.55;          // 3rd: коэф. сглаживающего фильтра (β = a3*BETA_K)

export const zero = () => new Array<number>(N).fill(0);

export interface Puzzle {
  a1: number[]; a2: number[]; a3: number[]; // параметры-решение
  base: number;                             // исходная «текущая» кривая (константа)
  target: number[];
  tests: FitReport[];                       // самопроверка при генерации
}

export interface Computed {
  result: number[]; inf1: number[]; inf2: number[]; inf3: number[];
}

export interface FitReport {
  label: string;
  maxErr: number; rms: number; inTol: number;
}

// ─── прямой расчёт кривой ────────────────────────────────────────────────────
// 1st: a1[p]·e^(−d·ln10/3), d = x−p ≥ 0            (сильно и локально, быстро тает)
// 2nd: a2[p]·(0.5·d + 0.1·d·cos(0.9d)·env[p]), d ≥ 1 (наклон + растущие биения)
// 3rd: в своей точке гасит биения всех более ранних 2nd (env *= 1−a3)
//      и дальше постоянно сглаживает линию: F = β·F_prev + (1−β)·raw
// inf3 = разница «с третьей настройкой» минус «без неё» — её вклад в результат.
export function computeCurves(a1: number[], a2: number[], a3: number[], base: number): Computed {
  const res = new Array<number>(N).fill(0);
  const inf1 = new Array<number>(N).fill(0);
  const inf2 = new Array<number>(N).fill(0);
  const env = new Array<number>(N).fill(1); // затухание биений per 2nd-источник
  let beta = 0;
  let prev = 0;

  for (let x = 0; x < N; x++) {
    if (a3[x] !== 0) {
      const m = 1 - a3[x];
      for (let p = 0; p < x; p++) env[p] *= m;   // гасим биения, начатые раньше
      beta = Math.min(0.55, a3[x] * BETA_K);     // фильтр действует и дальше
    }
    let s1 = 0;
    for (let p = 0; p <= x; p++) {
      if (a1[p] !== 0) s1 += a1[p] * Math.exp(-(x - p) * K1DECAY);
    }
    let s2 = 0;
    for (let p = 0; p < x; p++) {                // эффект 2nd — со следующей точки
      if (a2[p] !== 0) {
        const d = x - p;
        s2 += a2[p] * (SLOPE * d + WAMP * d * Math.cos(WFRQ * d) * env[p]);
      }
    }
    inf1[x] = s1;
    inf2[x] = s2;
    const raw = base + s1 + s2;
    res[x] = x === 0 ? raw : beta * prev + (1 - beta) * raw;
    prev = res[x];
  }

  // влияние 3rd = отклонение результата от «без сглаживания/гашения»
  const no3 = computeNo3(a1, a2, base);
  const inf3 = res.map((v, i) => v - no3[i]);

  return { result: res, inf1, inf2, inf3 };
}

function computeNo3(a1: number[], a2: number[], base: number): number[] {
  const res = new Array<number>(N).fill(0);
  for (let x = 0; x < N; x++) {
    let s1 = 0;
    for (let p = 0; p <= x; p++) if (a1[p] !== 0) s1 += a1[p] * Math.exp(-(x - p) * K1DECAY);
    let s2 = 0;
    for (let p = 0; p < x; p++) {
      if (a2[p] !== 0) {
        const d = x - p;
        s2 += a2[p] * (SLOPE * d + WAMP * d * Math.cos(WFRQ * d));
      }
    }
    res[x] = base + s1 + s2;
  }
  return res;
}

// ─── метрики ─────────────────────────────────────────────────────────────────
export function metrics(result: number[], target: number[]): FitReport {
  let maxErr = 0, sq = 0, inTol = 0;
  for (let i = 0; i < N; i++) {
    const e = Math.abs(result[i] - target[i]);
    if (e > maxErr) maxErr = e;
    sq += e * e;
    if (e <= TOL) inTol++;
  }
  return { label: "", maxErr, rms: Math.sqrt(sq / N), inTol };
}

// ─── жадный автоподбор только указанными типами настроек ─────────────────────
// Нужно, чтобы вживую увидеть: одним типом (и парой) задача не решается.
export function autoFit(types: number[], target: number[], base: number) {
  const a1 = zero(), a2 = zero(), a3 = zero();
  for (let round = 0; round < 2; round++) {
    for (const t of types) {
      if (t === 1) {
        for (let x = 0; x < N; x++) {
          const c = computeCurves(a1, a2, a3, base);
          const need = target[x] - c.result[x];
          a1[x] = clamp(Math.round(need), -3, 3);
        }
      } else if (t === 2) {
        for (let x = UNLOCK2; x < N; x++) {
          const L = Math.max(1, Math.min(5, N - 1 - x));
          const c = computeCurves(a1, a2, a3, base);
          const need = target[x + L] - c.result[x + L];
          a2[x] = clamp(Math.round((a2[x] + need / (SLOPE * L)) * 10) / 10, -3, 3);
        }
      } else {
        for (let x = UNLOCK3; x < N; x++) {
          let best = 0, bestScore = Infinity;
          for (let cand = 0; cand <= 0.801; cand += 0.05) {
            a3[x] = Math.round(cand * 100) / 100;
            const c = computeCurves(a1, a2, a3, base);
            let score = 0;
            const upto = Math.min(N, x + 7);
            for (let i = x; i < upto; i++) {
              const e = Math.abs(c.result[i] - target[i]);
              score += e * e;
            }
            if (score < bestScore) { bestScore = score; best = a3[x]; }
          }
          a3[x] = best;
        }
      }
    }
  }
  return { a1, a2, a3, comp: computeCurves(a1, a2, a3, base) };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ─── генерация достижимой цели ───────────────────────────────────────────────
// Цель = результат применения случайных валидных параметров (решение существует
// по построению). Плюс фильтры сложности: ни один тип и ни одна пара не должны
// сходиться жадным автоподбором — иначе перегенерируем.
export function generatePuzzle(): Puzzle {
  let last: Puzzle | null = null;
  for (let attempt = 0; attempt < 90; attempt++) {
    const a1 = zero(), a2 = zero(), a3 = zero();
    const base = Math.round((Math.random() * 4 - 2) * 2) / 2; // −2..2, шаг 0.5

    // 1st: часто, целые; в зоне 0..4 гарантируем «острые» пики (там цель
    // решается одной 1st — и только ей).
    for (let x = 0; x < N; x++) {
      if (x < 5) a1[x] = x % 2 === 0 ? rint(2, 3) * (Math.random() < 0.5 ? -1 : 1) : rint(0, 2) - 1;
      else if (Math.random() < 0.45) a1[x] = rint(-3, 3);
    }

    // 2nd: случайное блуждание наклона с возвратом к среднему (цель не уезжает
    // в бесконечность) + обязательный «кризис» — сильный 2nd, погашенный 3rd.
    let slope = 0, lastP = UNLOCK2 - 4;
    const crisisAt = rint(7, 15);
    for (let x = UNLOCK2; x < N; x++) {
      const want = x === crisisAt || (Math.random() < 0.26 && x - lastP >= 3);
      if (!want) continue;
      let kick: number;
      if (x === crisisAt) kick = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.2);
      else kick = (Math.random() * 2.4 - 1.2) - slope;
      a2[x] = clamp(Math.round((kick / SLOPE) * 10) / 10, -3, 3);
      if (a2[x] !== 0) { slope += a2[x] * SLOPE; lastP = x; }
    }

    // 3rd: гашение после кризиса + несколько случайных
    a3[clamp(crisisAt + rint(3, 6), UNLOCK3, N - 2)] = Math.round((0.45 + Math.random() * 0.25) * 20) / 20;
    let last3 = -9;
    for (let x = UNLOCK3; x < N; x++) {
      if (a3[x] === 0 && Math.random() < 0.22 && x - last3 >= 4) {
        a3[x] = Math.round((0.15 + Math.random() * 0.4) * 20) / 20;
      }
      if (a3[x] !== 0) last3 = x;
    }

    const target = computeCurves(a1, a2, a3, base).result;

    // фильтры: цель интересная + решение нужно из всех трёх типов
    const spread = Math.max(...target.map(v => Math.abs(v - base)));
    if (spread < 2.2) continue;

    const t = (label: string, types: number[]): FitReport => {
      const f = autoFit(types, target, base);
      return { ...metrics(f.comp.result, target), label };
    };
    const tests: FitReport[] = [
      t("только 1st", [1]), t("только 2nd", [2]), t("только 3rd", [3]),
      t("1st+2nd", [1, 2]), t("1st+3rd", [1, 3]), t("2nd+3rd", [2, 3]),
    ];
    const ok =
      tests[0].maxErr > TOL * 2 && tests[1].maxErr > TOL * 2 && tests[2].maxErr > TOL * 3 &&
      tests[3].maxErr > TOL * 1.5 && tests[4].maxErr > TOL * 1.5 && tests[5].maxErr > TOL * 1.5;
    const sol = metrics(computeCurves(a1, a2, a3, base).result, target);
    if (!ok || sol.maxErr > 1e-9) { last = { a1, a2, a3, base, target, tests }; continue; }
    return { a1, a2, a3, base, target, tests };
  }
  return last!; // теоретически недостижимо: фильтры мягкие
}

const rint = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
