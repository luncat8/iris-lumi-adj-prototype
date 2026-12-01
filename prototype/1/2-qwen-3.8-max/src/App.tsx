import { useEffect, useMemo, useRef, useState } from "react";
import {
  N, WIN, UNLOCK2, UNLOCK3, TOL,
  computeCurves, metrics, autoFit, generatePuzzle, zero,
} from "./game";

// ─── цвета ───────────────────────────────────────────────────────────────────
const C = {
  target: "#e8edf5",
  inf1: "#45c6f5",
  inf2: "#f5a742",
  inf3: "#c792f5",
};
const errColor = (e: number) =>
  e <= TOL ? "#46e08c" : e <= TOL * 2 ? "#ffd24a" : e <= TOL * 4 ? "#ff8a4c" : "#ff5468";

const fmt = (v: number, d = 2) =>
  (v >= 0 ? "+" : "") + v.toFixed(d);

// ─── геометрия графика ───────────────────────────────────────────────────────
const ML = 48, MR = 14, MT = 18, MB = 24, COLW = 66, CH = 330;
const CW = ML + WIN * COLW + MR;

export default function App() {
  const [puzzle, setPuzzle] = useState(() => generatePuzzle());
  const [a1, setA1] = useState(zero);
  const [a2, setA2] = useState(zero);
  const [a3, setA3] = useState(zero);
  const [x0, setX0] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [show, setShow] = useState({ i1: true, i2: true, i3: true });
  const [showSol, setShowSol] = useState(false);
  const backup = useRef<number[][] | null>(null);

  const comp = useMemo(() => computeCurves(a1, a2, a3, puzzle.base), [a1, a2, a3, puzzle.base]);
  const m = useMemo(() => metrics(comp.result, puzzle.target), [comp, puzzle]);
  const solved = m.maxErr <= TOL;

  // ─── действия ──────────────────────────────────────────────────────────────
  const newPuzzle = () => {
    setPuzzle(generatePuzzle());
    setA1(zero()); setA2(zero()); setA3(zero());
    setX0(0); setSel(null); setShowSol(false); backup.current = null;
  };
  const reset = () => {
    setA1(zero()); setA2(zero()); setA3(zero());
    setShowSol(false); backup.current = null;
  };
  const toggleSolution = () => {
    if (!showSol) {
      backup.current = [[...a1], [...a2], [...a3]];
      setA1([...puzzle.a1]); setA2([...puzzle.a2]); setA3([...puzzle.a3]);
      setShowSol(true);
    } else if (backup.current) {
      setA1(backup.current[0]); setA2(backup.current[1]); setA3(backup.current[2]);
      setShowSol(false); backup.current = null;
    }
  };
  const doFit = (types: number[]) => {
    const f = autoFit(types, puzzle.target, puzzle.base);
    setA1(f.a1); setA2(f.a2); setA3(f.a3);
    setShowSol(false); backup.current = null;
    const bad = f.comp.result.findIndex((v, i) => Math.abs(v - puzzle.target[i]) > TOL);
    if (bad >= 0) { setX0(Math.max(0, Math.min(N - WIN, bad - 3))); setSel(bad); }
  };
  const firstError = () => {
    const bad = comp.result.findIndex((v, i) => Math.abs(v - puzzle.target[i]) > TOL);
    if (bad >= 0) { setX0(Math.max(0, Math.min(N - WIN, bad - 3))); setSel(bad); }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") setX0(v => Math.max(0, v - 1));
      if (e.key === "ArrowRight") setX0(v => Math.min(N - WIN, v + 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const setAt = (setter: React.Dispatch<React.SetStateAction<number[]>>, x: number, v: number) => {
    setter(prev => prev.map((p, i) => (i === x ? v : p)));
    if (showSol) { setShowSol(false); backup.current = null; }
  };

  // ─── масштаб по Y для видимого окна ────────────────────────────────────────
  const xs = useMemo(() => Array.from({ length: WIN }, (_, i) => x0 + i), [x0]);
  const [yMin, yMax] = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const x of xs) {
      lo = Math.min(lo, puzzle.target[x], comp.result[x]);
      hi = Math.max(hi, puzzle.target[x], comp.result[x]);
    }
    const pad = Math.max(1, (hi - lo) * 0.15);
    return [lo - pad, hi + pad];
  }, [xs, puzzle, comp]);
  const X = (x: number) => ML + (x - x0) * COLW + COLW / 2;
  const Y = (y: number) => MT + (CH - MT - MB) * (1 - (y - yMin) / (yMax - yMin));

  const gridStep = useMemo(() => {
    for (const s of [0.25, 0.5, 1, 2, 5]) if ((yMax - yMin) / s <= 8) return s;
    return 10;
  }, [yMin, yMax]);

  const path = (vals: number[]) =>
    xs.map((x, i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(vals[x]).toFixed(1)}`).join("");

  const pick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * CW;
    const x = Math.round((px - ML - COLW / 2) / COLW) + x0;
    if (x >= x0 && x < x0 + WIN) setSel(x);
  };

  // ─── рендер ────────────────────────────────────────────────────────────────
  return (
    <div className="wrap">
      <header>
        <div>
          <h1>Калибровка кривой <span className="dim">· прототип</span></h1>
          <p className="sub">
            Совмести <b className="t-target">цель</b> и <b className="t-res">результат</b>.
            Каждая настройка действует только в будущее. Допуск ±{TOL}.
          </p>
        </div>
        <div className="statusbox">
          <span className={solved ? "badge ok" : "badge bad"}>{solved ? "РЕШЕНО ✓" : "НЕ РЕШЕНО"}</span>
          <div className="stat">
            макс |Δ| <b style={{ color: errColor(m.maxErr) }}>{m.maxErr.toFixed(3)}</b>
            &nbsp;· rms <b>{m.rms.toFixed(3)}</b>
            &nbsp;· в допуске <b>{m.inTol}/{N}</b>
          </div>
        </div>
      </header>

      <div className="toolbar">
        <button className="btn acc" onClick={newPuzzle}>⟳ новая кривая</button>
        <button className="btn" onClick={toggleSolution}>{showSol ? "скрыть решение" : "показать решение"}</button>
        <button className="btn" onClick={reset}>сброс</button>
        <span className="sep" />
        <span className="lbl">автоподбор:</span>
        <button className="btn c1" onClick={() => doFit([1])}>только 1st</button>
        <button className="btn c2" onClick={() => doFit([2])}>только 2nd</button>
        <button className="btn c3" onClick={() => doFit([3])}>только 3rd</button>
        <span className="sep" />
        <button className="btn" onClick={() => setX0(v => Math.max(0, v - 1))}>◀</button>
        <span className="pos mono">x {x0}…{x0 + WIN - 1} / {N - 1}</span>
        <button className="btn" onClick={() => setX0(v => Math.min(N - WIN, v + 1))}>▶</button>
        <button className="btn" onClick={firstError}>к первой ошибке →</button>
      </div>

      {/* график */}
      <div className="card">
        <svg viewBox={`0 0 ${CW} ${CH}`} className="chart" onClick={pick}>
          <defs>
            <clipPath id="plot"><rect x={ML} y={MT} width={CW - ML - MR} height={CH - MT - MB} /></clipPath>
          </defs>
          {/* зона «решается одной 1st» */}
          {x0 < UNLOCK2 && (
            <>
              <rect x={ML} y={MT} width={X(Math.min(UNLOCK2 - 1, x0 + WIN - 1)) + COLW / 2 - ML}
                height={CH - MT - MB} fill="#45c6f5" opacity={0.05} />
              <text x={ML + 6} y={MT + 14} className="svg-note" fill="#45c6f5">зона 1st — решается без 2nd/3rd</text>
            </>
          )}
          {/* сетка по Y */}
          {Array.from({ length: Math.floor((yMax - yMin) / gridStep) + 1 }, (_, i) => {
            const v = Math.ceil(yMin / gridStep) * gridStep + i * gridStep;
            if (v > yMax) return null;
            return (
              <g key={i}>
                <line x1={ML} x2={CW - MR} y1={Y(v)} y2={Y(v)} className="grid" />
                <text x={ML - 6} y={Y(v) + 3} className="svg-tick" textAnchor="end">{v.toFixed(gridStep < 1 ? 1 : 0)}</text>
              </g>
            );
          })}
          {/* границы разблокировки */}
          {[UNLOCK2, UNLOCK3].map(u => u > x0 && u <= x0 + WIN - 1 && (
            <g key={u}>
              <line x1={X(u) - COLW / 2} x2={X(u) - COLW / 2} y1={MT} y2={CH - MB} className="unlock" />
              <text x={X(u) - COLW / 2 + 4} y={MT + 12} className="svg-note"
                fill={u === UNLOCK2 ? C.inf2 : C.inf3}>+{u === UNLOCK2 ? "2nd" : "3rd"}</text>
            </g>
          ))}
          {/* подписи X */}
          {xs.map(x => (
            <text key={x} x={X(x)} y={CH - MB + 16} className="svg-tick" textAnchor="middle"
              fill={sel === x ? "#fff" : undefined}>{x}</text>
          ))}
          <g clipPath="url(#plot)">
            {show.i1 && <path d={path(comp.inf1)} fill="none" stroke={C.inf1} strokeWidth={1.3} opacity={0.75} />}
            {show.i2 && <path d={path(comp.inf2)} fill="none" stroke={C.inf2} strokeWidth={1.3} opacity={0.75} />}
            {show.i3 && <path d={path(comp.inf3)} fill="none" stroke={C.inf3} strokeWidth={1.3} opacity={0.75} />}
            <path d={path(puzzle.target)} fill="none" stroke={C.target} strokeWidth={2}
              strokeDasharray="7 5" opacity={0.85} />
            {/* результат: сегменты, крашенные по ошибке */}
            {xs.slice(0, -1).map(x => {
              const e = (Math.abs(comp.result[x] - puzzle.target[x]) + Math.abs(comp.result[x + 1] - puzzle.target[x + 1])) / 2;
              return <line key={x} x1={X(x)} y1={Y(comp.result[x])} x2={X(x + 1)} y2={Y(comp.result[x + 1])}
                stroke={errColor(e)} strokeWidth={2.6} />;
            })}
            {xs.map(x => {
              const e = Math.abs(comp.result[x] - puzzle.target[x]);
              return <circle key={x} cx={X(x)} cy={Y(comp.result[x])} r={sel === x ? 6 : 4.5}
                fill={errColor(e)} stroke="#0e1420" strokeWidth={1.5} className="pt"
                onClick={ev => { ev.stopPropagation(); setSel(x); }} />;
            })}
          </g>
        </svg>

        <div className="legendrow">
          <span className="lg"><i style={{ background: C.target }} /> цель</span>
          <span className="lg"><i className="sw-res" /> результат (цвет = ошибка)</span>
          {([["i1", C.inf1, "влияние 1st"], ["i2", C.inf2, "влияние 2nd"], ["i3", C.inf3, "влияние 3rd"]] as const).map(([k, c, t]) => (
            <label key={k} className="lg tog">
              <input type="checkbox" checked={show[k]} onChange={e => setShow(s => ({ ...s, [k]: e.target.checked }))} />
              <i style={{ background: c }} /> {t}
            </label>
          ))}
          {sel !== null && (
            <span className="inspector mono">
              x={sel}: цель <b>{puzzle.target[sel].toFixed(2)}</b> · рез <b>{comp.result[sel].toFixed(2)}</b> ·
              Δ <b style={{ color: errColor(Math.abs(comp.result[sel] - puzzle.target[sel])) }}>{fmt(comp.result[sel] - puzzle.target[sel])}</b> ·
              1st {fmt(comp.inf1[sel])} · 2nd {fmt(comp.inf2[sel])} · 3rd {fmt(comp.inf3[sel])}
            </span>
          )}
        </div>
      </div>

      {/* слайдеры под точками */}
      <div className="card">
        <div className="sliders">
          {xs.map(x => {
            const e = Math.abs(comp.result[x] - puzzle.target[x]);
            return (
              <div key={x} className={"col" + (sel === x ? " seld" : "")}>
                <div className="colhead mono" onClick={() => setSel(x)}>
                  <span className="xlab">x{x}</span>
                  <span className="errpill" style={{ background: errColor(e) + "26", color: errColor(e) }}>
                    {fmt(comp.result[x] - puzzle.target[x])}
                  </span>
                </div>
                <div className="srow">
                  <span className="chip c1">1</span>
                  <input type="range" min={-3} max={3} step={1} value={a1[x]}
                    onChange={ev => setAt(setA1, x, +ev.target.value)} />
                  <span className="val mono">{a1[x] > 0 ? "+" : ""}{a1[x]}</span>
                </div>
                <div className="srow">
                  <span className="chip c2">2</span>
                  {x >= UNLOCK2 ? (
                    <>
                      <input type="range" min={-3} max={3} step={0.1} value={a2[x]}
                        onChange={ev => setAt(setA2, x, +ev.target.value)} />
                      <span className="val mono">{fmt(a2[x], 1)}</span>
                    </>
                  ) : <span className="lock mono">с x{UNLOCK2}</span>}
                </div>
                <div className="srow">
                  <span className="chip c3">3</span>
                  {x >= UNLOCK3 ? (
                    <>
                      <input type="range" min={0} max={0.8} step={0.05} value={a3[x]}
                        onChange={ev => setAt(setA3, x, +ev.target.value)} />
                      <span className="val mono">{a3[x].toFixed(2)}</span>
                    </>
                  ) : <span className="lock mono">с x{UNLOCK3}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* обзор всей кривой */}
      <div className="card">
        <svg viewBox="0 0 800 46" className="overview" onClick={e => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * 800;
          setX0(Math.max(0, Math.min(N - WIN, Math.round((px - 20) / (760 / (N - 1))) - Math.floor(WIN / 2))));
        }}>
          {[UNLOCK2, UNLOCK3].map(u => (
            <line key={u} x1={20 + u * (760 / (N - 1))} x2={20 + u * (760 / (N - 1))} y1={6} y2={40} className="unlock" />
          ))}
          <rect x={20 + x0 * (760 / (N - 1)) - 6} y={4} width={(WIN - 1) * (760 / (N - 1)) + 12} height={38}
            fill="none" stroke="#5b7bb0" strokeWidth={1.5} rx={4} />
          {Array.from({ length: N }, (_, x) => {
            const e = Math.abs(comp.result[x] - puzzle.target[x]);
            return <circle key={x} cx={20 + x * (760 / (N - 1))} cy={23} r={4} fill={errColor(e)} />;
          })}
          {Array.from({ length: N }, (_, x) => x % 5 === 0 && (
            <text key={x} x={20 + x * (760 / (N - 1))} y={45} className="svg-tick" textAnchor="middle">{x}</text>
          ))}
        </svg>
        <div className="hint">клик по обзору — переместить окно · ←/→ — листать</div>
      </div>

      {/* самопроверка и формулы */}
      <details className="card details">
        <summary>самопроверка баланса + формулы</summary>
        <p className="dim">
          Жадный автоподбор каждой комбинацией типов. Если где-то кроме полного решения стоит ✓ —
          загадка перегенерируется, так что вживую ты всегда видишь ✗ (кнопки «автоподбор» выше делают то же самое).
        </p>
        <table className="tests mono">
          <tbody>
            {puzzle.tests.map(t => (
              <tr key={t.label}>
                <td>{t.label}</td>
                <td>макс {t.maxErr.toFixed(2)}</td>
                <td>rms {t.rms.toFixed(2)}</td>
                <td className={t.maxErr <= TOL ? "ok" : "fail"}>{t.maxErr <= TOL ? "✓ сошлось" : "✗ не решено"}</td>
              </tr>
            ))}
            <tr>
              <td>полное решение</td><td>макс 0.00</td><td>rms 0.00</td><td className="ok">✓ по построению</td>
            </tr>
          </tbody>
        </table>
        <ul className="formulas mono dim">
          <li><b className="t-c1">1st</b> (целое −3…+3, со своей точки): K₁(d) = 10^(−d/3) — спад ×10 за 3 шага</li>
          <li><b className="t-c2">2nd</b> (−3…+3, с x≥{UNLOCK2}, со следующей точки): 0.5·d + 0.1·d·cos(0.9d)·env — наклон + расходящиеся биения</li>
          <li><b className="t-c3">3rd</b> (0…0.8, с x≥{UNLOCK3}): гасит биения (env ×= 1−a3) и постоянно сглаживает: F = β·F′ + (1−β)·raw, β = 0.55·a3</li>
          <li>цель = base({puzzle.base}) + случайные валидные параметры → решение существует по построению</li>
        </ul>
      </details>
    </div>
  );
}
