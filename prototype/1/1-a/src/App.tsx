import { useCallback, useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  N,
  R1,
  R2,
  R3,
  TOL,
  TYPE_COLORS,
  TYPE_NAMES,
  devColor,
  emptyParams,
  evaluate,
  fmtPlain,
  fmtSigned,
  isMatch,
  type Params,
  type Range,
} from "./game/model";
import { generatePuzzle, type Puzzle } from "./game/generator";
import { snapTo } from "./game/rng";
import { Chart } from "./components/Chart";
import { InfluenceStrips } from "./components/InfluenceStrips";
import { SliderGrid } from "./components/SliderGrid";
import { HelpModal } from "./components/HelpModal";
import { NumField } from "./components/NumField";
import { IconCheck, IconEye, IconHelp, IconRefresh, IconReset } from "./components/Icons";
import { cn } from "./utils/cn";

type Key = keyof Params;
const RANGES: Record<Key, Range> = { v1: R1, v2: R2, s: R3 };
const newSeed = () => Math.floor(Math.random() * 2000000000);

function Btn({
  primary,
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; icon?: boolean }) {
  return (
    <button
      {...rest}
      className={cn(
        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2937]/30",
        primary
          ? "bg-[#1f2937] text-white hover:bg-[#111827] active:bg-black"
          : "border border-[var(--line)] bg-white text-[#1f2937] hover:bg-[#f7f6f2] active:bg-[#efece6]",
        icon && "w-9 justify-center px-0",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-[var(--line)] bg-white p-4 shadow-[0_1px_2px_rgba(31,41,55,0.04)]", className)}>{children}</div>
  );
}

function Toggle({
  label,
  color,
  dashed,
  checked,
  onChange,
}: {
  label: string;
  color?: string;
  dashed?: boolean;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-1.5 text-[12px] text-[#374151]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 cursor-pointer accent-[#1f2937]" />
      {color && <span className="inline-block w-5 border-t-2" style={{ borderColor: color, borderTopStyle: dashed ? "dashed" : "solid" }} />}
      {label}
    </label>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />;
}

function Row({ k, v, dot, color, strong }: { k: string; v: string; dot?: string; color?: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-[#6b7280]">
        {dot && <Dot c={dot} />}
        {k}
      </span>
      <span className={cn("tnum text-[#1f2937]", strong && "font-semibold")} style={color ? { color } : undefined}>
        {v}
      </span>
    </div>
  );
}

function CheckRow({ ok, title, detail, note }: { ok: boolean; title: string; detail: string; note?: string }) {
  return (
    <div className="flex items-start gap-2">
      <span
        className={cn(
          "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[12px] font-bold leading-none",
          ok ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#fef3c7] text-[#b45309]",
        )}
      >
        {ok ? <IconCheck size={10} /> : "!"}
      </span>
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-[#1f2937]">
          {title} — {ok ? "не проходит" : "проходит"}
        </div>
        <div className="tnum text-[12px] leading-snug text-[#6b7280]">
          {detail}
          {note ? ` · ${note}` : ""}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [puzzle, setPuzzle] = useState<Puzzle>(() => generatePuzzle(newSeed()));
  const [params, setParamsState] = useState<Params>(emptyParams);
  const [moves, setMoves] = useState(0);
  const [solutionShown, setSolutionShown] = useState(false);
  const [selectedX, setSelectedX] = useState(0);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [show, setShow] = useState({ initial: true, target: true, result: true, influences: true });
  const [helpOpen, setHelpOpen] = useState(false);

  const paramsRef = useRef<Params>(params);
  const animRef = useRef<number | null>(null);
  const selectedRef = useRef(selectedX);
  const helpOpenRef = useRef(helpOpen);
  selectedRef.current = selectedX;
  helpOpenRef.current = helpOpen;

  const curve = useMemo(() => evaluate(params, puzzle.initial), [params, puzzle]);
  const delta = useMemo(() => puzzle.target.map((t, i) => t - curve.result[i]), [puzzle, curve]);
  const needed = useMemo(() => puzzle.target.map((t, i) => t - puzzle.initial[i]), [puzzle]);
  const matched = delta.filter(isMatch).length;
  const won = matched === N;

  const stopAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);
  const applyParams = useCallback((p: Params) => {
    paramsRef.current = p;
    setParamsState(p);
  }, []);
  const commit = useCallback(() => setMoves((m) => m + 1), []);

  const newPuzzle = () => {
    stopAnim();
    setPuzzle(generatePuzzle(newSeed()));
    applyParams(emptyParams());
    setMoves(0);
    setSolutionShown(false);
    setSelectedX(0);
  };
  const resetAll = () => {
    stopAnim();
    applyParams(emptyParams());
    setMoves(0);
    setSolutionShown(false);
  };
  const showSolution = () => {
    stopAnim();
    const from = paramsRef.current;
    const to = puzzle.solution;
    const t0 = performance.now();
    const dur = 800;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      const p = emptyParams();
      for (let i = 0; i < N; i++) {
        p.v1[i] = snapTo(from.v1[i] + (to.v1[i] - from.v1[i]) * e, R1.step);
        p.v2[i] = snapTo(from.v2[i] + (to.v2[i] - from.v2[i]) * e, R2.step);
        p.s[i] = snapTo(from.s[i] + (to.s[i] - from.s[i]) * e, R3.step);
      }
      applyParams(p);
      animRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animRef.current = requestAnimationFrame(step);
    setSolutionShown(true);
  };
  const changeValue = (key: Key, i: number, raw: number) => {
    stopAnim();
    const r = RANGES[key];
    const cur = paramsRef.current;
    const p: Params = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
    p[key][i] = Math.min(r.max, Math.max(r.min, snapTo(raw, r.step)));
    applyParams(p);
  };
  /** Поставить 1ю в точке так, чтобы результат совпал с целью (в пределах диапазона). */
  const alignPoint = (x: number) => {
    stopAnim();
    const cur = paramsRef.current;
    const res = evaluate(cur, puzzle.initial).result[x];
    const want = snapTo(cur.v1[x] + (puzzle.target[x] - res), R1.step);
    const p: Params = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
    p.v1[x] = Math.min(R1.max, Math.max(R1.min, want));
    applyParams(p);
    commit();
  };
  const alignRef = useRef(alignPoint);
  alignRef.current = alignPoint;

  useEffect(() => () => stopAnim(), [stopAnim]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setHelpOpen(false);
        return;
      }
      if (helpOpenRef.current || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.code === "KeyA") {
        e.preventDefault();
        alignRef.current(selectedRef.current);
      } else if (e.code === "BracketRight") {
        e.preventDefault();
        setSelectedX((v) => (v + 1) % N);
      } else if (e.code === "BracketLeft") {
        e.preventDefault();
        setSelectedX((v) => (v - 1 + N) % N);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { checks } = puzzle;
  const selDelta = delta[selectedX];
  const selMatch = isMatch(selDelta);
  const needV1 = params.v1[selectedX] + selDelta;
  const shortOf = Math.abs(needV1) > R1.max + 1e-9;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3">
          <div>
            <h1 className="text-[16px] font-semibold leading-tight text-[#1f2937]">Настройка кривой</h1>
            <p className="tnum text-[12px] text-[#6b7280]">прототип · seed {puzzle.seed}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="tnum mr-1 text-[13px] text-[#6b7280]">
              Ходов: <b className="font-semibold text-[#1f2937]">{moves}</b>
            </span>
            <Btn onClick={resetAll}>
              <IconReset /> Сбросить
            </Btn>
            <Btn onClick={showSolution}>
              <IconEye /> Показать решение
            </Btn>
            <Btn primary onClick={newPuzzle}>
              <IconRefresh /> Новая случайная
            </Btn>
            <Btn icon onClick={() => setHelpOpen(true)} aria-label="Правила">
              <IconHelp />
            </Btn>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1320px] flex-wrap items-start gap-6 px-6 py-6">
        <section className="flex w-[960px] min-w-[900px] max-w-full flex-col gap-5">
          <Card className="relative">
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-[13px] font-semibold text-[#374151]">Кривые</span>
              <Toggle label="начальная" color="#9ca3af" dashed checked={show.initial} onChange={(v) => setShow((s) => ({ ...s, initial: v }))} />
              <Toggle label="целевая" color="#111827" checked={show.target} onChange={(v) => setShow((s) => ({ ...s, target: v }))} />
              <Toggle label="результат" color="#475569" checked={show.result} onChange={(v) => setShow((s) => ({ ...s, result: v }))} />
              <span className="ml-auto text-[12px] text-[#6b7280]">клик — выбрать точку · A — выровнять 1й · [ ] — соседняя точка</span>
            </div>
            <Chart
              initial={puzzle.initial}
              target={puzzle.target}
              result={curve.result}
              v1={params.v1}
              s={params.s}
              showInitial={show.initial}
              showTarget={show.target}
              showResult={show.result}
              selectedX={selectedX}
              hoverX={hoverX}
              onHover={setHoverX}
              onSelect={setSelectedX}
            />
            {won && (
              <div className="rise pointer-events-none absolute left-1/2 top-[88px] flex items-center gap-2 rounded-full bg-[#16a34a] px-4 py-2 text-[13px] font-semibold text-white shadow-lg">
                <IconCheck size={14} />
                Все {N} точек совпадают{solutionShown ? " — решение показано" : ` — за ${moves} ходов`}
              </div>
            )}
          </Card>

          <Card>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-[13px] font-semibold text-[#374151]">Настройки по точкам</span>
              <span className="flex items-center gap-1.5 text-[12px] text-[#374151]">
                <Dot c={TYPE_COLORS.v1} /> {TYPE_NAMES.v1}
              </span>
              <span className="flex items-center gap-1.5 text-[12px] text-[#374151]">
                <Dot c={TYPE_COLORS.v2} /> {TYPE_NAMES.v2}
              </span>
              <span className="flex items-center gap-1.5 text-[12px] text-[#374151]">
                <Dot c={TYPE_COLORS.s} /> {TYPE_NAMES.s}
              </span>
              <span className="ml-auto text-[12px] text-[#6b7280]">перетаскивание · стрелки — точно · двойной клик — сброс</span>
            </div>
            <SliderGrid
              params={params}
              delta={delta}
              selectedX={selectedX}
              hoverX={hoverX}
              onChange={changeValue}
              onCommit={commit}
              onSelect={setSelectedX}
              onHover={setHoverX}
            />
          </Card>

          <Card>
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="text-[13px] font-semibold text-[#374151]">Вклад настроек</span>
              <Toggle label="показывать" checked={show.influences} onChange={(v) => setShow((s) => ({ ...s, influences: v }))} />
              <span className="ml-auto text-[12px] text-[#6b7280]">сдвиг от начальной · серый пунктир — требуемый сдвиг (цель − начальная)</span>
            </div>
            {show.influences && <InfluenceStrips c1={curve.c1} c2={curve.c2} c3={curve.c3} needed={needed} selectedX={selectedX} />}
          </Card>
        </section>

        <aside className="flex min-w-[280px] flex-1 flex-col gap-5" style={{ maxWidth: 340 }}>
          <Card>
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-[#374151]">Совпадение</span>
              <span className="tnum text-[24px] font-semibold leading-none text-[#1f2937]">
                {matched}
                <span className="text-[14px] font-normal text-[#6b7280]"> / {N}</span>
              </span>
            </div>
            <div className="mt-3 grid grid-cols-12 gap-1">
              {delta.map((d, i) => (
                <div key={i} className="h-3 rounded-sm transition-colors" style={{ background: devColor(d) }} title={`x=${i}: Δ ${fmtSigned(d)}`} />
              ))}
            </div>
            <p className="mt-2 text-[12px] leading-snug text-[#6b7280]">
              Δ = цель − результат. Зелёный — совпало (|Δ| ≤ {TOL}), красный — большое отклонение. 1я — толчок, 2я — дальняя волна, 3я удерживает
              достигнутое. Подробно — кнопка «?».
            </p>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#374151]">Точка x = {selectedX}</span>
              <button
                onClick={() => {
                  const cur = paramsRef.current;
                  const p: Params = { v1: [...cur.v1], v2: [...cur.v2], s: [...cur.s] };
                  p.v1[selectedX] = 0;
                  p.v2[selectedX] = 0;
                  p.s[selectedX] = 0;
                  stopAnim();
                  applyParams(p);
                  commit();
                }}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-[#6b7280] hover:bg-[#f0efea] hover:text-[#1f2937] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2937]/30"
              >
                обнулить точку
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
              <Row k="Начальная" v={fmtPlain(puzzle.initial[selectedX])} />
              <Row k="Целевая" v={fmtPlain(puzzle.target[selectedX])} />
              <Row k="Результат" v={fmtPlain(curve.result[selectedX])} />
              <Row k="Δ" v={fmtSigned(selDelta)} color={selMatch ? "#16a34a" : devColor(selDelta)} strong />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <button
                onClick={() => alignPoint(selectedX)}
                disabled={selMatch}
                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg bg-[#1f2937] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#111827] active:bg-black disabled:cursor-not-allowed disabled:bg-[#e5e2da] disabled:text-[#6b7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2937]/30"
              >
                Выровнять 1й
                <kbd className="rounded border border-white/40 px-1 text-[12px] font-normal leading-4 disabled:border-[#9ca3af]">A</kbd>
              </button>
              <span className="tnum text-[12px] text-[#6b7280]">{selMatch ? "точка совпадает" : `1я → ${fmtSigned(needV1)}`}</span>
            </div>
            {shortOf && (
              <div className="mt-2 rounded-md bg-[#fef3c7] px-2.5 py-1.5 text-[12px] leading-snug text-[#92400e]">
                Одной 1й не хватает: нужно {fmtPlain(needV1)} при пределе ±{R1.max}. Подведите кривую раньше — 2й или 3й.
              </div>
            )}

            <div className="mt-3 flex flex-col gap-2">
              <NumField label={TYPE_NAMES.v1} color={TYPE_COLORS.v1} value={params.v1[selectedX]} range={R1} onChange={(v) => changeValue("v1", selectedX, v)} onCommit={commit} />
              <NumField label={TYPE_NAMES.v2} color={TYPE_COLORS.v2} value={params.v2[selectedX]} range={R2} onChange={(v) => changeValue("v2", selectedX, v)} onCommit={commit} />
              <NumField label={TYPE_NAMES.s} color={TYPE_COLORS.s} value={params.s[selectedX]} range={R3} onChange={(v) => changeValue("s", selectedX, v)} onCommit={commit} />
            </div>
            <div className="mt-3 flex flex-col gap-1 border-t border-[var(--line)] pt-2 text-[13px]">
              <Row k="Требуемый сдвиг" v={fmtSigned(needed[selectedX])} strong />
              <Row k={TYPE_NAMES.v1} dot={TYPE_COLORS.v1} v={fmtSigned(curve.c1[selectedX])} />
              <Row k={TYPE_NAMES.v2} dot={TYPE_COLORS.v2} v={fmtSigned(curve.c2[selectedX])} />
              <Row k={TYPE_NAMES.s} dot={TYPE_COLORS.s} v={fmtSigned(curve.c3[selectedX])} />
            </div>
          </Card>

          <Card>
            <div className="text-[13px] font-semibold text-[#374151]">Проверка головоломки</div>
            <p className="mt-1 text-[12px] leading-snug text-[#6b7280]">Можно ли совпасть без 3й настройки? При заданных 2й/3й значения 1й подбираются однозначно.</p>
            <p className="mt-1 text-[12px] leading-snug text-[#6b7280]">
              Почему 3я необходима: к x=2 1я дотягивается до ≈16.7, 1я+2я — до ≈19, а 1я+3я (толчок + удержание) — до 27. Цель в первых точках уходит на 21–27,
              поэтому генератор строит «убегающую» цель.
            </p>
            <div className="mt-3 flex flex-col gap-3">
              <CheckRow
                ok={!checks.only1.passable}
                title="Только 1я"
                detail={
                  checks.only1.passable
                    ? `совпадает, max|1я| = ${checks.only1.bestMaxAbs.toFixed(1)}`
                    : `нужна 1я = ${checks.only1.bestMaxAbs.toFixed(1)} при пределе ${R1.max} (x=${checks.only1.atX})`
                }
                note="точно"
              />
              <CheckRow
                ok={!checks.only12.passable}
                title="1я + 2я"
                detail={`лучшая из ${checks.only12.attempts} попыток: max|1я| = ${checks.only12.bestMaxAbs.toFixed(1)}`}
                note="поиск"
              />
              <CheckRow
                ok={!checks.only13.passable}
                title="1я + 3я"
                detail={`лучшая из ${checks.only13.attempts} попыток: max|1я| = ${checks.only13.bestMaxAbs.toFixed(1)}`}
                note="для справки"
              />
            </div>
            <div className="tnum mt-3 border-t border-[var(--line)] pt-2 text-[12px] leading-snug text-[#6b7280]">
              Решение (все три): max|1я| = {checks.solutionMaxAbs.toFixed(1)}, 3я используется в {checks.solutionStops} из {N} точек.
            </div>
            {puzzle.degraded && (
              <div className="mt-2 rounded-md bg-[#fef3c7] px-2 py-1.5 text-[12px] leading-snug text-[#92400e]">
                Не удалось гарантировать, что без 3й не пройти. Нажмите «Новая случайная».
              </div>
            )}
          </Card>
        </aside>
      </main>

      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
