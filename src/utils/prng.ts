/**
 * 100% deterministic PRNG & canonical hashing utilities.
 * Zero Math.random() calls exist anywhere in the synthesis pipeline.
 */

export type RngFn = () => number;

/** Mulberry32 deterministic 32-bit PRNG returning values in [0, 1). */
export function createRng(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix multiple integers into a well-distributed 32-bit deterministic seed. */
export function hashInts(...values: number[]): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < values.length; i++) {
    const v = Math.imul(values[i] | 0, 0x9e3779b1) >>> 0;
    h ^= v;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic float range helper in [min, max). */
export function randRange(rng: RngFn, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Compute an 8-hex-character FNV-1a fingerprint over a numeric stream. */
export function fingerprintNumbers(nums: number[]): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < nums.length; i++) {
    const quantized = Math.round(nums[i] * 10000);
    h ^= quantized & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (quantized >>> 8) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (quantized >>> 16) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Format Latin digits into Persian digits for Persian UI copy. */
export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/** Smooth cubic hermite interpolation clamped to [0, 1]. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Quintic smooth ease-in-out for luxurious molecular arrival motion. */
export function easeInOutQuint(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
}

/** Ease-out cubic with subtle crisp settle. */
export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}
