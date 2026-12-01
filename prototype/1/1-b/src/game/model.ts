// Pure game math. No DOM / React here, so it can be run from a node script too.
//
// x is discrete: n = 0 .. N-1. Adjustment points sit every S steps (k = 0 .. K-1, at n = k*S).
// Every adjustment only affects the future (n >= its own point).
//
//   (1) a_k  "impulse"  : a * (TAIL1 + (1-TAIL1) * R1^d)          -> strong, drops ~10x in 3 steps, 0.1*a stays forever
//   (2) b_k  "far"      : SLOPE2*b*d + WAVE2*b|b| * GROW^d * sin(w d) -> slope + self-growing wave (starts 1 step later)
//   (3) c_k  "filter"   : the wave that arrives from the past is multiplied by (1 - c/10) at this point,
//                         so only the smoothed line goes on into the future. Trend / constant offsets pass through.
//
// d = number of steps since the adjustment point.

export const CFG = {
  S: 6, // steps between adjustment points
  R1: 0.2, // (1) decay per step
  TAIL1: 0.1, // (1) permanent level
  SLOPE2: 0.05, // (2) slope per step per unit
  WAVE2: 0.02, // (2) wave amplitude per b*|b|
  GROW: 1.04, // (2) wave growth per step
  PERIOD: 7.4, // (2) wave period in steps (not a multiple of S on purpose)
  A_MAX: 9,
  B_MAX: 9,
  C_MAX: 9,
  TOL: 0.05, // win: max |current - target| < TOL
  MIN_GAP: 0.25, // a level is accepted only if with fewer slider types max error provably stays >= MIN_GAP (5x TOL)
};

export type Stage = 1 | 2 | 3;
export type Mode = "curve" | "line";

export interface Params {
  a: number[];
  b: number[];
  c: number[];
}

export interface Sim {
  e1: number[]; // total effect of all (1)
  e2: number[]; // total effect of all (2) as if there were no filters
  e3: number[]; // what the filters (3) change
  g: number[]; // e1 + e2 + e3
}

export interface Use {
  a: boolean;
  b: boolean;
  c: boolean;
}

export function zeroParams(K: number): Params {
  return { a: new Array(K).fill(0), b: new Array(K).fill(0), c: new Array(K).fill(0) };
}

export function cloneParams(p: Params): Params {
  return { a: p.a.slice(), b: p.b.slice(), c: p.c.slice() };
}

export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

type Arr = number[] | Float64Array;

function core(p: Params, K: number, N: number, g: Arr, e1?: Arr, e2?: Arr, e3?: Arr) {
  const { S, R1, TAIL1, SLOPE2, WAVE2, GROW, PERIOD } = CFG;
  const wr = GROW * Math.cos((2 * Math.PI) / PERIOD);
  const wi = GROW * Math.sin((2 * Math.PI) / PERIOD);
  let u = 0; // (1) fast decaying part
  let off = 0; // (1) permanent part
  let slope = 0; // (2) accumulated slope
  let lvl = 0; // (2) level produced by the slope
  let zr = 0, zi = 0; // (2) wave after filters; output = zi
  let rr = 0, ri = 0; // (2) wave as if there were no filters
  for (let n = 0; n < N; n++) {
    if (n % S === 0) {
      const k = n / S;
      if (k < K) {
        const a = p.a[k] || 0;
        const b = p.b[k] || 0;
        const c = p.c[k] || 0;
        u += (1 - TAIL1) * a;
        off += TAIL1 * a;
        // filter acts on what came from the past, before this point adds its own wave
        const rho = 1 - c / 10;
        zr *= rho;
        zi *= rho;
        slope += SLOPE2 * b;
        const w = WAVE2 * b * Math.abs(b);
        zr += w;
        rr += w;
      }
    }
    const v1 = u + off;
    g[n] = v1 + lvl + zi;
    if (e1) e1[n] = v1;
    if (e2) e2[n] = lvl + ri;
    if (e3) e3[n] = zi - ri;
    u *= R1;
    lvl += slope;
    let t = zr * wr - zi * wi;
    zi = zr * wi + zi * wr;
    zr = t;
    t = rr * wr - ri * wi;
    ri = rr * wi + ri * wr;
    rr = t;
  }
}

export function simulate(p: Params, K: number): Sim {
  const N = K * CFG.S;
  const s: Sim = { e1: new Array(N), e2: new Array(N), e3: new Array(N), g: new Array(N) };
  core(p, K, N, s.g, s.e1, s.e2, s.e3);
  return s;
}

export function errStats(g: Arr, gStar: Arr) {
  let max = 0, ss = 0, ok = 0;
  for (let n = 0; n < gStar.length; n++) {
    const d = Math.abs(g[n] - gStar[n]);
    if (d > max) max = d;
    if (d < CFG.TOL) ok++;
    ss += d * d;
  }
  return { max, rms: Math.sqrt(ss / gStar.length), ok, n: gStar.length };
}

/* ---------- least squares: best possible fit if sliders could take any real value ---------- */

// Without filters the model is linear in (a_k, b_k, q_k) where q_k = WAVE2*b_k|b_k|.
// With only "a" columns the residual is the exact optimum for (1) alone with fractional, unlimited values.
export function columns(K: number, kinds: Array<"a" | "b" | "q">): Float64Array[] {
  const { S, R1, TAIL1, SLOPE2, GROW, PERIOD } = CFG;
  const N = K * S;
  const cols: Float64Array[] = [];
  for (let k = 0; k < K; k++) {
    for (const kind of kinds) {
      const col = new Float64Array(N);
      for (let n = k * S; n < N; n++) {
        const d = n - k * S;
        if (kind === "a") col[n] = TAIL1 + (1 - TAIL1) * Math.pow(R1, d);
        else if (kind === "b") col[n] = SLOPE2 * d;
        else col[n] = Math.pow(GROW, d) * Math.sin((2 * Math.PI * d) / PERIOD);
      }
      cols.push(col);
    }
  }
  return cols;
}

export function lsqResidualRms(cols: Float64Array[], y: Arr): number {
  const m = cols.length, N = y.length;
  // normalise columns for conditioning
  const A = cols.map((c) => {
    let s = 0;
    for (let n = 0; n < N; n++) s += c[n] * c[n];
    const inv = s > 0 ? 1 / Math.sqrt(s) : 0;
    return c.map((v) => v * inv);
  });
  const M: number[][] = [];
  for (let i = 0; i < m; i++) {
    const row = new Array(m + 1).fill(0);
    for (let j = 0; j < m; j++) {
      let s = 0;
      for (let n = 0; n < N; n++) s += A[i][n] * A[j][n];
      row[j] = s;
    }
    row[i] += 1e-10;
    let r = 0;
    for (let n = 0; n < N; n++) r += A[i][n] * y[n];
    row[m] = r;
    M.push(row);
  }
  for (let i = 0; i < m; i++) {
    let piv = i;
    for (let r = i + 1; r < m; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
    [M[i], M[piv]] = [M[piv], M[i]];
    const d = M[i][i];
    if (Math.abs(d) < 1e-14) continue;
    for (let r = i + 1; r < m; r++) {
      const f = M[r][i] / d;
      if (f === 0) continue;
      for (let j = i; j <= m; j++) M[r][j] -= f * M[i][j];
    }
  }
  const x = new Array(m).fill(0);
  for (let i = m - 1; i >= 0; i--) {
    let s = M[i][m];
    for (let j = i + 1; j < m; j++) s -= M[i][j] * x[j];
    x[i] = Math.abs(M[i][i]) < 1e-14 ? 0 : s / M[i][i];
  }
  let ss = 0;
  for (let n = 0; n < N; n++) {
    let v = y[n];
    for (let i = 0; i < m; i++) v -= A[i][n] * x[i];
    ss += v * v;
  }
  return Math.sqrt(ss / N);
}

function ranges(use: Use) {
  const span = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  return {
    a: use.a ? span(-CFG.A_MAX, CFG.A_MAX) : [0],
    b: use.b ? span(-CFG.B_MAX, CFG.B_MAX) : [0],
    c: use.c ? span(0, CFG.C_MAX) : [0],
  };
}

/* ---------- exhaustive proof on the real (integer) sliders ---------- */

// Effects are causal, so segment k (the S points starting at adjustment point k) depends only on
// sliders 0..k. To win, EVERY point must be within tolerance, so we can search point by point and
// drop a branch as soon as its segment cannot be matched. If no branch survives, it is a proof
// that no slider setting of the allowed types gets max|error| < tol.
export interface Proof {
  found: Params | null; // a setting that matches everything within tol, if one exists
  reach: number; // how many leading adjustment points could be matched before every branch died
  complete: boolean; // false if the search was cut off (then nothing is proven)
}

export function prove(gStar: Arr, K: number, use: Use, tol: number, nodeCap = 300000): Proof {
  const { S, R1, TAIL1, SLOPE2, WAVE2, GROW, PERIOD } = CFG;
  const wr = GROW * Math.cos((2 * Math.PI) / PERIOD);
  const wi = GROW * Math.sin((2 * Math.PI) / PERIOD);
  const r = ranges(use);
  const p = zeroParams(K);
  let reach = 0, nodes = 0, capped = false;

  const dfs = (k: number, u: number, off: number, slope: number, lvl: number, zr: number, zi: number): boolean => {
    if (k > reach) reach = k;
    if (k === K) return true;
    if (++nodes > nodeCap) {
      capped = true;
      return false;
    }
    const n0 = k * S;
    for (const c of r.c) {
      const rho = 1 - c / 10;
      for (const a of r.a) {
        // at the point itself only (1) and (3) act
        if (Math.abs(u + a + off + lvl + rho * zi - gStar[n0]) >= tol) continue;
        for (const b of r.b) {
          let u2 = u + (1 - TAIL1) * a, lvl2 = lvl;
          const off2 = off + TAIL1 * a, slope2 = slope + SLOPE2 * b;
          let xr = rho * zr + WAVE2 * b * Math.abs(b), xi = rho * zi;
          let ok = true;
          for (let d = 0; d < S; d++) {
            if (d > 0 && Math.abs(u2 + off2 + lvl2 + xi - gStar[n0 + d]) >= tol) {
              ok = false;
              break;
            }
            u2 *= R1;
            lvl2 += slope2;
            const t = xr * wr - xi * wi;
            xi = xr * wi + xi * wr;
            xr = t;
          }
          if (!ok) continue;
          p.a[k] = a;
          p.b[k] = b;
          p.c[k] = c;
          if (dfs(k + 1, u2, off2, slope2, lvl2, xr, xi)) return true;
          if (capped) return false;
        }
      }
    }
    p.a[k] = p.b[k] = p.c[k] = 0;
    return false;
  };

  const found = dfs(0, 0, 0, 0, 0, 0, 0);
  return { found: found ? cloneParams(p) : null, reach, complete: !capped };
}

/* ---------- level generation ---------- */

export interface Level {
  seed: number;
  K: number;
  N: number;
  stage: Stage;
  mode: Mode;
  base: number[]; // initial random curve (all sliders at 0)
  target: number[]; // base + gStar
  gStar: number[]; // effect of the hidden solution
  sol: Params;
  solSim: Sim;
  bound1: number; // RMS error that remains with only (1) even if fractional / unlimited values were allowed
  proof1: Proof; // exhaustive search over real slider positions, only (1), tolerance MIN_GAP
  proof12: Proof; // same for (1)+(2)
  attempts: number;
}

export function randomParams(rng: () => number, K: number, stage: Stage): Params {
  const ri = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  const p = zeroParams(K);
  let slopeSum = 0, lvl = 0;
  for (let k = 0; k < K; k++) {
    p.a[k] = rng() < 0.25 ? 0 : ri(-CFG.A_MAX, CFG.A_MAX);
    if (stage >= 2) {
      // with no filters in the target (stage 2) waves only grow, so long curves get gentler values
      const soft = K <= 8 ? 6 : K <= 12 ? 5 : K <= 16 ? 4 : 3;
      let b = stage === 2 ? ri(-soft, soft) : rng() < 0.25 ? ri(-CFG.B_MAX, CFG.B_MAX) : ri(-6, 6);
      // keep the overall trend bounded: do not let slope / level run away
      if (Math.abs(slopeSum + b) > 8 || (Math.abs(lvl) > 6 && lvl * (slopeSum + b) > 0 && lvl * b > 0)) b = -b;
      slopeSum += b;
      lvl += slopeSum * CFG.SLOPE2 * CFG.S;
      p.b[k] = b;
    }
    if (stage >= 3) p.c[k] = k === 0 || rng() < 0.3 ? 0 : ri(1, CFG.C_MAX);
  }
  return p;
}

export function makeLevel(seed: number, K: number, stage: Stage, mode: Mode): Level {
  const rng = mulberry32(seed * 7919 + K * 31 + stage);
  const N = K * CFG.S;
  const colsA = columns(K, ["a"]);
  let sol = zeroParams(K);
  let solSim = simulate(sol, K);
  let proof1: Proof = { found: null, reach: 0, complete: true };
  let proof12: Proof = proof1;
  let attempts = 0;
  for (; attempts < 300; ) {
    attempts++;
    sol = randomParams(rng, K, stage);
    solSim = simulate(sol, K);
    let peak = 0;
    for (const v of solSim.g) peak = Math.max(peak, Math.abs(v));
    if (peak > 30) continue;
    proof1 = prove(solSim.g, K, { a: true, b: false, c: false }, CFG.MIN_GAP);
    proof12 = prove(solSim.g, K, { a: true, b: true, c: false }, CFG.MIN_GAP);
    if (stage >= 2 && !(proof1.complete && !proof1.found)) continue;
    if (stage >= 3 && !(proof12.complete && !proof12.found)) continue;
    break;
  }
  const bound1 = lsqResidualRms(colsA, solSim.g);
  const gStar = solSim.g;

  // separate stream for the visible curve so that curve/line modes share the same solution
  const rng2 = mulberry32(seed * 104729 + 17);
  const gauss = () => rng2() + rng2() + rng2() + rng2() - 2;
  let base: number[], target: number[];
  if (mode === "line") {
    const y0 = (rng2() - 0.5) * 6;
    const k = (rng2() - 0.5) * 0.12;
    target = Array.from({ length: N }, (_, n) => y0 + k * n);
    base = target.map((v, n) => v - gStar[n]);
  } else {
    base = [];
    let y = (rng2() - 0.5) * 6, v = 0;
    for (let n = 0; n < N; n++) {
      base.push(y);
      v = 0.8 * v + 0.45 * gauss();
      y += v - 0.03 * y;
    }
    target = base.map((v2, n) => v2 + gStar[n]);
  }
  return { seed, K, N, stage, mode, base, target, gStar, sol, solSim, bound1, proof1, proof12, attempts };
}

/* ---------- automatic search on the real (integer) sliders ---------- */

function sse(p: Params, K: number, gStar: Arr, buf: Float64Array, n0: number, n1: number) {
  core(p, K, n1, buf);
  let s = 0;
  for (let n = n0; n < n1; n++) {
    const d = buf[n] - gStar[n];
    s += d * d;
  }
  return s;
}

// "Human" strategy: go left to right, at every point try every combination of the allowed
// sliders and keep the one that matches the next `look` segments best.
export function sequentialFit(gStar: Arr, K: number, use: Use, look = 1): Params {
  const N = K * CFG.S;
  const buf = new Float64Array(N);
  const r = ranges(use);
  const p = zeroParams(K);
  for (let k = 0; k < K; k++) {
    const n0 = k * CFG.S, n1 = Math.min(N, n0 + look * CFG.S);
    let best = Infinity, ba = 0, bb = 0, bc = 0;
    for (const a of r.a)
      for (const b of r.b)
        for (const c of r.c) {
          p.a[k] = a;
          p.b[k] = b;
          p.c[k] = c;
          const e = sse(p, K, gStar, buf, n0, n1);
          if (e < best - 1e-12) {
            best = e;
            ba = a;
            bb = b;
            bc = c;
          }
        }
    p.a[k] = ba;
    p.b[k] = bb;
    p.c[k] = bc;
  }
  return p;
}

// Coordinate descent over the whole curve: move one slider at a time while it helps.
export function polish(start: Params, gStar: Arr, K: number, use: Use): Params {
  const N = K * CFG.S;
  const buf = new Float64Array(N);
  const r = ranges(use);
  const p = cloneParams(start);
  if (!use.a) p.a.fill(0);
  if (!use.b) p.b.fill(0);
  if (!use.c) p.c.fill(0);
  let cur = sse(p, K, gStar, buf, 0, N);
  for (let sweep = 0; sweep < 40; sweep++) {
    let improved = false;
    for (let k = 0; k < K; k++) {
      for (const key of ["a", "b", "c"] as const) {
        if (!use[key]) continue;
        const keep = p[key][k];
        let bestV = keep;
        for (const v of r[key]) {
          if (v === keep) continue;
          p[key][k] = v;
          const e = sse(p, K, gStar, buf, 0, N);
          if (e < cur - 1e-12) {
            cur = e;
            bestV = v;
            improved = true;
          }
        }
        p[key][k] = bestV;
      }
    }
    if (!improved) break;
  }
  return p;
}

export interface FitResult {
  params: Params;
  max: number;
  rms: number;
  ok: number;
}

export function bestFit(gStar: Arr, K: number, use: Use, extra: Params[] = []): FitResult {
  const N = K * CFG.S;
  const buf = new Float64Array(N);
  const starts = [zeroParams(K), sequentialFit(gStar, K, use, 1), sequentialFit(gStar, K, use, 2), ...extra];
  let best: Params | null = null, bestE = Infinity;
  for (const s of starts) {
    const p = polish(s, gStar, K, use);
    const e = sse(p, K, gStar, buf, 0, N);
    if (e < bestE) {
      bestE = e;
      best = p;
    }
  }
  core(best!, K, N, buf);
  const st = errStats(buf, gStar);
  return { params: best!, max: st.max, rms: st.rms, ok: st.ok };
}

export interface CheckResult {
  only1: FitResult; // closest setting found with only (1)
  only12: FitResult; // closest setting found with (1)+(2)
  all: FitResult; // plain left-to-right search with all three types, no hints from the solution
}

export function runCheck(level: Level): CheckResult {
  const { gStar, K, sol } = level;
  return {
    only1: bestFit(gStar, K, { a: true, b: false, c: false }, [sol]),
    only12: bestFit(gStar, K, { a: true, b: true, c: false }, [sol]),
    all: (() => {
      const p = sequentialFit(gStar, K, { a: true, b: true, c: true }, 1);
      const buf = new Float64Array(K * CFG.S);
      core(p, K, K * CFG.S, buf);
      const st = errStats(buf, gStar);
      return { params: p, max: st.max, rms: st.rms, ok: st.ok };
    })(),
  };
}
