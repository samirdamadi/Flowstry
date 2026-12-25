import type { ElementSymbol } from '../types/chemistry';

export interface ElementInfo {
  symbol: ElementSymbol;
  nameFa: string;
  nameEn: string;
  atomicNumber: number;
  atomicWeight: number;
  /** Standard CPK display color (refined for dark laboratory studio) */
  cpkColor: string;
  /** Visual sphere radius in Ångström-relative units */
  displayRadius: number;
  /** Typical neutral covalent valence */
  defaultValence: number;
  /** C-X or H-X bond length in Ångströms */
  hBondLength: number;
}

export const ELEMENTS: Record<ElementSymbol, ElementInfo> = {
  C: {
    symbol: 'C',
    nameFa: 'کربن',
    nameEn: 'Carbon',
    atomicNumber: 6,
    atomicWeight: 12.011,
    cpkColor: '#64748b',
    displayRadius: 0.36,
    defaultValence: 4,
    hBondLength: 1.09,
  },
  H: {
    symbol: 'H',
    nameFa: 'هیدروژن',
    nameEn: 'Hydrogen',
    atomicNumber: 1,
    atomicWeight: 1.008,
    cpkColor: '#f1f5f9',
    displayRadius: 0.21,
    defaultValence: 1,
    hBondLength: 0.74,
  },
  O: {
    symbol: 'O',
    nameFa: 'اکسیژن',
    nameEn: 'Oxygen',
    atomicNumber: 8,
    atomicWeight: 15.999,
    cpkColor: '#ef4444',
    displayRadius: 0.34,
    defaultValence: 2,
    hBondLength: 0.96,
  },
  N: {
    symbol: 'N',
    nameFa: 'نیتروژن',
    nameEn: 'Nitrogen',
    atomicNumber: 7,
    atomicWeight: 14.007,
    cpkColor: '#3b82f6',
    displayRadius: 0.35,
    defaultValence: 3,
    hBondLength: 1.01,
  },
  Mg: {
    symbol: 'Mg',
    nameFa: 'منیزیم',
    nameEn: 'Magnesium',
    atomicNumber: 12,
    atomicWeight: 24.305,
    cpkColor: '#10b981',
    displayRadius: 0.48,
    defaultValence: 4,
    hBondLength: 1.7,
  },
};

export function computeMolarMassFromCounts(
  counts: Partial<Record<ElementSymbol, number>>,
): number {
  let mass = 0;
  (Object.keys(counts) as ElementSymbol[]).forEach((el) => {
    const n = counts[el] ?? 0;
    mass += n * ELEMENTS[el].atomicWeight;
  });
  return Math.round(mass * 100) / 100;
}

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

export function formatFormulaFromCounts(
  counts: Partial<Record<ElementSymbol, number>>,
  charge = 0,
): string {
  const order: ElementSymbol[] = ['C', 'H', 'Mg', 'N', 'O'];
  let out = '';
  for (const el of order) {
    const n = counts[el] ?? 0;
    if (n <= 0) continue;
    out += el;
    if (n > 1) {
      out += String(n)
        .split('')
        .map((c) => SUBSCRIPTS[c] ?? c)
        .join('');
    }
  }
  if (charge > 0) out += charge === 1 ? '⁺' : `${charge}⁺`;
  if (charge < 0) out += charge === -1 ? '⁻' : `${Math.abs(charge)}⁻`;
  return out;
}
