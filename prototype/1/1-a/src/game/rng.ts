export type RNG = () => number;

/** Детерминированный ГПСЧ (mulberry32) — цель воспроизводима по seed. */
export function mulberry32(seed: number): RNG {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (r: RNG, lo: number, hi: number) => lo + (hi - lo) * r();

/** Округление к шагу слайдера, без -0 и float-шума. */
export function snapTo(v: number, step: number): number {
  const s = Math.round(v / step) * step;
  const r = Number(s.toFixed(2));
  return r === 0 ? 0 : r;
}
