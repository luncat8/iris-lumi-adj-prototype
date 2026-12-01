import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Chart, COLORS, PADL, chartWidth, diffColor, fitDx } from "./components/Chart";
import type { Vis } from "./components/Chart";
import { VSlider } from "./components/VSlider";
import { CFG, cloneParams, errStats, makeLevel, runCheck, simulate, zeroParams } from "./game/model";
import type { CheckResult, Mode, Params, Proof, Stage } from "./game/model";

interface Cfg {
  seed: number;
  K: number;
  stage: Stage;
  mode: Mode;
}

const newSeed = () => 1000 + Math.floor(Math.random() * 99000);
const f2 = (v: number) => (v > 999 ? v.toExponential(1) : v.toFixed(2));
const signed = (v: number) => (v > 0 ? "+" + v : v < 0 ? "−" + -v : "0");

const TYPES = [
  { key: "a", n: "①", name: "импульс", color: COLORS.e1, min: -CFG.A_MAX, max: CFG.A_MAX, stage: 1 },
  { key: "b", n: "②", name: "дальнее действие", color: COLORS.e2, min: -CFG.B_MAX, max: CFG.B_MAX, stage: 2 },
  { key: "c", n: "③", name: "фильтр", color: COLORS.e3, min: 0, max: CFG.C_MAX, stage: 3 },
] as const;

function proofText(p: Proof, K: number) {
  if (!p.complete) return "перебор оборван, не доказано";
  if (p.found) return "проходится";
  return `пройти нельзя: совпадают максимум первые ${p.reach} из ${K} участков, дальше тупик`;
}

export default function App() {
  const [cfg, setCfg] = useState<Cfg>(() => ({ seed: newSeed(), K: 12, stage: 3, mode: "curve" }));
  const [params, setParams] = useState<Params>(() => zeroParams(12));
  const [showSol, setShowSol] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [vis, setVis] = useState<Vis>({ base: true, e1: true, e2: true, e3: true, d: true });
  const [activeK, setActiveK] = useState<number | null>(null);

  const level = useMemo(() => makeLevel(cfg.seed, cfg.K, cfg.stage, cfg.mode), [cfg]);
  const sim = useMemo(() => simulate(params, level.K), [params, level.K]);
  const stats = errStats(sim.g, level.gStar);
  const won = stats.max < CFG.TOL;

  // curve/line share the same hidden solution, so sliders survive a mode switch
  const reconfigure = (next: Partial<Cfg>) => {
    const c = { ...cfg, ...next };
    setCfg(c);
    if (c.seed !== cfg.seed || c.K !== cfg.K || c.stage !== cfg.stage) {
      setParams(zeroParams(c.K));
      setShowSol(false);
      setCheck(null);
    }
  };

  const setOne = (key: "a" | "b" | "c", k: number, v: number) => {
    const p = cloneParams(params);
    p[key][k] = v;
    setParams(p);
  };

  // chart fills the panel; long curves keep a minimum step and scroll sideways
  const boxRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(900);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setAvail(el.clientWidth - 16);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dx = fitDx(level.N, avail);
  const W = chartWidth(level.N, dx);

  return (
    <main className="mx-auto max-w-[1280px] p-4">
      <h1 className="text-lg font-semibold">Подгонка кривой · прототип</h1>
      <p className="muted mb-3 max-w-[80ch]">
        Сдвигайте слайдеры под точками, чтобы цветная линия легла на чёрную. Каждая настройка меняет только то, что
        правее её точки. Значения целые: стрелки ↑↓ двигают на 1, двойной клик или «0» сбрасывает.
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="primary" onClick={() => reconfigure({ seed: newSeed() })}>Новая случайная</button>
        <button onClick={() => setParams(zeroParams(level.K))}>Сброс</button>
        <button onClick={() => setShowSol(!showSol)} aria-pressed={showSol}>
          {showSol ? "Скрыть решение" : "Показать решение"}
        </button>
        {showSol && <button onClick={() => setParams(cloneParams(level.sol))}>Применить решение</button>}
        <button onClick={() => setCheck(runCheck(level))}>Проверка</button>
        <span className="mx-1 h-5 w-px bg-[var(--line)]" />
        <label className="flex items-center gap-1">
          <span className="muted">Этап</span>
          <select value={cfg.stage} onChange={(e) => reconfigure({ stage: Number(e.target.value) as Stage })}>
            <option value={1}>только ①</option>
            <option value={2}>① + ②</option>
            <option value={3}>① + ② + ③</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <span className="muted">Цель</span>
          <select value={cfg.mode} onChange={(e) => reconfigure({ mode: e.target.value as Mode })}>
            <option value="curve">кривая</option>
            <option value="line">прямая</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <span className="muted">Точек</span>
          <select value={cfg.K} onChange={(e) => reconfigure({ K: Number(e.target.value) })}>
            {[8, 12, 16, 24].map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          <span className="muted">seed</span>
          <input
            type="number"
            className="num w-24"
            value={cfg.seed}
            onChange={(e) => reconfigure({ seed: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
          />
        </label>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        <div className="num flex flex-wrap items-center gap-x-4 gap-y-1 whitespace-nowrap" aria-live="polite">
          <span>
            max|Δ| <b style={{ color: diffColor(stats.max) }}>{f2(stats.max)}</b>
          </span>
          <span>RMS {f2(stats.rms)}</span>
          <span>
            точек совпало {stats.ok}/{stats.n}
          </span>
          <span
            className="rounded px-2 py-0.5 font-sans font-semibold"
            style={won ? { background: diffColor(0), color: "#fff" } : { color: "var(--muted)", fontWeight: 400 }}
          >
            {won ? "✓ Совпало" : `цель: max|Δ| < ${CFG.TOL}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <span className="flex items-center gap-1">
            <i className="inline-block h-0.5 w-5" style={{ background: COLORS.target }} /> цель
          </span>
          {(
            [
              ["base", "исходная", COLORS.base],
              ["e1", "вклад ①", COLORS.e1],
              ["e2", "вклад ② без фильтра", COLORS.e2],
              ["e3", "поправка ③", COLORS.e3],
              ["d", "Δ", diffColor(1.2)],
            ] as const
          ).map(([k, label, color]) => (
            <label key={k} className="flex cursor-pointer items-center gap-1">
              <input type="checkbox" checked={vis[k]} onChange={() => setVis({ ...vis, [k]: !vis[k] })} style={{ accentColor: color }} />
              <span style={{ color }}>{label}</span>
            </label>
          ))}
          <span className="num flex items-center gap-1" title="Цвет результата = расстояние до цели">
            <span className="muted font-sans">|Δ|</span>
            {[0, 0.1, 0.4, 1, 2, 3].map((d) => (
              <span key={d} className="flex items-center gap-0.5">
                <i className="inline-block h-3 w-3 rounded-sm" style={{ background: diffColor(d) }} />
                {d === 3 ? "3+" : d}
              </span>
            ))}
          </span>
        </div>
      </div>

      <div ref={boxRef} className="panel overflow-x-auto p-2" onMouseLeave={() => setActiveK(null)}>
        <div style={{ width: W }}>
          <Chart level={level} sim={sim} vis={vis} activeK={activeK} dx={dx} />
          <div style={{ position: "relative", height: 150, marginTop: 2 }}>
            {Array.from({ length: level.K }, (_, k) => (
              <div
                key={k}
                role="group"
                aria-label={`Точка x=${k * CFG.S}`}
                onMouseEnter={() => setActiveK(k)}
                style={{ position: "absolute", left: PADL + k * CFG.S * dx - 32, width: 64, top: 0 }}
                className="flex gap-[2px]"
              >
                {TYPES.map((t) => {
                  const off = t.stage > cfg.stage;
                  const v = params[t.key][k] ?? 0;
                  return (
                    <div key={t.key} className="flex w-5 flex-col items-center">
                      <span className="text-[11px] leading-4" style={{ color: off ? "#c4c3bc" : t.color }}>{t.n}</span>
                      <VSlider
                        value={v}
                        min={t.min}
                        max={t.max}
                        color={t.color}
                        disabled={off}
                        ghost={showSol && !off ? level.sol[t.key][k] : null}
                        label={`${t.n} ${t.name}, точка x=${k * CFG.S}`}
                        onChange={(nv) => setOne(t.key, k, nv)}
                        onActive={() => setActiveK(k)}
                      />
                      <span className="num text-[11px] leading-5" style={{ color: off || v === 0 ? "#a3a29b" : t.color }}>
                        {signed(v)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {check && (
        <section className="panel mt-3 overflow-x-auto p-3">
          <div className="mb-1 font-semibold">Проверка уровня (seed {level.seed})</div>
          <table className="check" style={{ minWidth: 680 }}>
            <thead>
              <tr>
                <th>Какие слайдеры</th>
                <th>Полный перебор всех положений, допуск {CFG.MIN_GAP} (в {CFG.MIN_GAP / CFG.TOL} раз мягче победного)</th>
                <th>Ближайшее, что нашёл автопоиск</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>только ①</td>
                <td>
                  {proofText(level.proof1, level.K)}
                  {!level.proof1.found && <span className="muted"> · даже с дробными значениями RMS ≥ {f2(level.bound1)}</span>}
                </td>
                <td className="num whitespace-nowrap">max|Δ| {f2(check.only1.max)} · {check.only1.ok}/{level.N} точек</td>
                <td><button className="small" onClick={() => setParams(cloneParams(check.only1.params))}>загрузить</button></td>
              </tr>
              <tr>
                <td>① + ②</td>
                <td>{proofText(level.proof12, level.K)}</td>
                <td className="num whitespace-nowrap">max|Δ| {f2(check.only12.max)} · {check.only12.ok}/{level.N} точек</td>
                <td><button className="small" onClick={() => setParams(cloneParams(check.only12.params))}>загрузить</button></td>
              </tr>
              <tr>
                <td>① + ② + ③</td>
                <td>
                  {check.all.max < CFG.TOL
                    ? "проходится: поиск слева направо, точка за точкой, без подсказок"
                    : "поиск слева направо не дошёл до конца"}
                </td>
                <td className="num whitespace-nowrap">max|Δ| {f2(check.all.max)} · {check.all.ok}/{level.N} точек</td>
                <td><button className="small" onClick={() => setParams(cloneParams(check.all.params))}>загрузить</button></td>
              </tr>
            </tbody>
          </table>
          {cfg.stage < 3 && (
            <p className="muted mt-1 text-[13px]">
              На этапе «{cfg.stage === 1 ? "только ①" : "① + ②"}» цель построена только из доступных настроек, поэтому
              она ими и проходится.
            </p>
          )}
        </section>
      )}

      <details className="mt-3 max-w-[90ch]">
        <summary className="cursor-pointer font-semibold">Формулы</summary>
        <div className="mt-2 space-y-2">
          <p className="muted">
            x дискретный, точки настройки стоят через каждые {CFG.S} шагов. d — число шагов от точки настройки, влияние
            есть только при d ≥ 0. Результат = исходная кривая + сумма вкладов всех точек.
          </p>
          <p>
            <b style={{ color: COLORS.e1 }}>① импульс</b>, a от −9 до +9, действует с самой точки:{" "}
            <span className="num">a · (0.1 + 0.9 · 0.2^d)</span>. По шагам: 1 → 0.28 → 0.14 → 0.11 → … → 0.1. Сильный
            толчок гаснет за 3 шага, но 0.1·a остаётся навсегда и копится от точки к точке.
          </p>
          <p>
            <b style={{ color: COLORS.e2 }}>② дальнее действие</b>, b от −9 до +9, действует со следующего шага:{" "}
            <span className="num">0.05·b·d + 0.02·b·|b| · 1.04^d · sin(2πd / 7.4)</span>. Наклон плюс волна, которая сама
            растёт. Волна пропорциональна b², поэтому сильный сдвиг чинит ближайший участок и раскачивает всё дальше.
          </p>
          <p>
            <b style={{ color: COLORS.e3 }}>③ фильтр</b>, c от 0 до 9, действует в самой точке: волна, пришедшая из
            прошлого, умножается на <span className="num">(1 − c/10)</span>. Наклон и постоянные сдвиги проходят как
            есть, собственная волна точки не фильтруется. Дальше уходит только сглаженная линия.
          </p>
          <p className="muted">
            Цель — это та же исходная кривая с эффектом случайного набора a, b, c, поэтому она точно достижима. Уровень
            принимается, только если перебор доказал, что без ③ (и без ②) он не проходится.
          </p>
        </div>
      </details>
    </main>
  );
}
