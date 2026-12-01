// Verification of the game rules over many random levels.
// build: npx esbuild src/game/model.ts --bundle --format=esm --outfile=/tmp/model.mjs
// run:   node scripts/verify.mjs
import * as M from "/tmp/model.mjs";

const { CFG } = M;
const q = (arr, f) => [...arr].sort((x, y) => x - y)[Math.min(arr.length - 1, Math.floor(arr.length * f))];
const fmt = (v) => v.toFixed(2);
const row = (name, arr) =>
  console.log(`  ${name.padEnd(46)} min ${fmt(q(arr, 0))}   p10 ${fmt(q(arr, 0.1))}   median ${fmt(q(arr, 0.5))}   max ${fmt(q(arr, 1))}`);

// sanity: with no filters the model equals the linear combination used for the lower bound
{
  const K = 12, rng = M.mulberry32(5);
  const p = M.randomParams(rng, K, 2);
  const g = M.simulate(p, K).g;
  const cols = M.columns(K, ["a", "b", "q"]);
  let worst = 0;
  for (let n = 0; n < g.length; n++) {
    let v = 0;
    for (let k = 0; k < K; k++)
      v += cols[3 * k][n] * p.a[k] + cols[3 * k + 1][n] * p.b[k] + cols[3 * k + 2][n] * CFG.WAVE2 * p.b[k] * Math.abs(p.b[k]);
    worst = Math.max(worst, Math.abs(v - g[n]));
  }
  console.log("linear-model sanity (should be ~0):", worst.toExponential(2));
}

const SEEDS = Number(process.argv[2] || 150);
const only1 = { a: true, b: false, c: false }, only12 = { a: true, b: true, c: false }, all = { a: true, b: true, c: true };
for (const K of [8, 12, 24]) {
  for (const stage of [2, 3]) {
    const att = [], b1 = [], r1 = [], r12 = [], f1max = [], f12max = [], f12rms = [], f1ok = [], f12ok = [], peak = [];
    let solved = 0, proved1 = 0, proved12 = 0, provedAll = 0, mismatch = 0;
    const t0 = Date.now();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const L = M.makeLevel(seed, K, stage, "curve");
      const c = M.runCheck(L);
      att.push(L.attempts);
      b1.push(L.bound1);
      r1.push(L.proof1.reach);
      r12.push(L.proof12.reach);
      peak.push(Math.max(...L.gStar.map(Math.abs)));
      f1max.push(c.only1.max);
      f1ok.push(c.only1.ok / L.N);
      f12max.push(c.only12.max);
      f12rms.push(c.only12.rms);
      f12ok.push(c.only12.ok / L.N);
      if (c.all.max < CFG.TOL) solved++;
      if (L.proof1.complete && !L.proof1.found) proved1++;
      if (L.proof12.complete && !L.proof12.found) proved12++;
      // the exhaustive search with all three types at the real win tolerance must find a winning setting
      const pa = M.prove(L.gStar, K, all, CFG.TOL);
      if (pa.found) {
        provedAll++;
        if (M.errStats(M.simulate(pa.found, K).g, L.gStar).max >= CFG.TOL) mismatch++;
      }
      // consistency: best found fits must never beat what the proof says is impossible
      if (stage === 3 && c.only12.max < CFG.MIN_GAP) mismatch++;
      if (c.only1.max < CFG.MIN_GAP) mismatch++;
    }
    console.log(`\nK=${K} points, stage ${stage} (target built from ${stage === 2 ? "1+2" : "1+2+3"}), ${SEEDS} seeds, win tol ${CFG.TOL}, ${Date.now() - t0} ms`);
    row("generation attempts per level", att);
    row("peak |effect of solution|", peak);
    row("only (1): RMS left even with fractional values", b1);
    row("only (1): closest found, max|d|", f1max);
    row("only (1): share of points matched", f1ok);
    row("only (1): points reachable before dead end", r1);
    row("(1)+(2): closest found, max|d|", f12max);
    row("(1)+(2): closest found, RMS", f12rms);
    row("(1)+(2): share of points matched", f12ok);
    row("(1)+(2): points reachable before dead end", r12);
    console.log(`  PROVEN impossible (max|d| >= ${CFG.MIN_GAP} for every slider setting): only (1): ${proved1}/${SEEDS}   (1)+(2): ${proved12}/${SEEDS}`);
    console.log(`  solvable with all three: exhaustive ${provedAll}/${SEEDS}, plain left-to-right search ${solved}/${SEEDS}   inconsistencies: ${mismatch}`);
  }
}
