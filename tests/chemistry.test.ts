import { describe, expect, it } from 'vitest';
import { MOLECULES_BY_ID, MOLECULES_LIST } from '../src/chemistry/molecules';
import { FLOWERS } from '../src/chemistry/flowers';
import type { Atom3D, Bond3D, ElementSymbol } from '../src/types/chemistry';

const EXPECTED_FORMULAS: Record<
  string,
  { formula: string; mass: number; charge?: number; pubchemCid: number }
> = {
  'beta-d-glucose': { formula: 'C₆H₁₂O₆', mass: 180.16, pubchemCid: 64689 },
  'chlorophyll-a': { formula: 'C₅₅H₇₂MgN₄O₅', mass: 893.51, pubchemCid: 12085802 },
  'benzyl-acetate': { formula: 'C₉H₁₀O₂', mass: 150.18, pubchemCid: 8785 },
  'beta-ocimene': { formula: 'C₁₀H₁₆', mass: 136.24, pubchemCid: 5281553 },
  lutein: { formula: 'C₄₀H₅₆O₂', mass: 568.88, pubchemCid: 5281243 },
  indole: { formula: 'C₈H₇N', mass: 117.15, pubchemCid: 798 },
  cyanidin: { formula: 'C₁₅H₁₁O₆⁺', mass: 287.24, charge: 1, pubchemCid: 128861 },
  citronellol: { formula: 'C₁₀H₂₀O', mass: 156.27, pubchemCid: 7793 },
  geraniol: { formula: 'C₁₀H₁₈O', mass: 154.25, pubchemCid: 637566 },
  'beta-damascenone': { formula: 'C₁₃H₁₈O', mass: 190.29, pubchemCid: 5366074 },
  pelargonidin: { formula: 'C₁₅H₁₁O₅⁺', mass: 271.24, charge: 1, pubchemCid: 440832 },
  'tulipalin-a': { formula: 'C₅H₆O₂', mass: 98.1, pubchemCid: 68352 },
  eucalyptol: { formula: 'C₁₀H₁₈O', mass: 154.25, pubchemCid: 2758 },
  quercetin: { formula: 'C₁₅H₁₀O₇', mass: 302.24, pubchemCid: 5280343 },
  delphinidin: { formula: 'C₁₅H₁₁O₇⁺', mass: 303.24, charge: 1, pubchemCid: 128853 },
  crocetin: { formula: 'C₂₀H₂₄O₄', mass: 328.41, pubchemCid: 5281232 },
  safranal: { formula: 'C₁₀H₁₄O', mass: 150.22, pubchemCid: 61041 },
  isophorone: { formula: 'C₉H₁₄O', mass: 138.21, pubchemCid: 6544 },
  petunidin: { formula: 'C₁₆H₁₃O₇⁺', mass: 317.27, charge: 1, pubchemCid: 441774 },
  phenylacetaldehyde: { formula: 'C₈H₈O', mass: 120.15, pubchemCid: 998 },
  'cinnamyl-alcohol': { formula: 'C₉H₁₀O', mass: 134.18, pubchemCid: 5315892 },
  'alpha-pinene': { formula: 'C₁₀H₁₆', mass: 136.24, pubchemCid: 82227 },
  'cis-jasmone': { formula: 'C₁₁H₁₆O', mass: 164.25, pubchemCid: 1549018 },
  'methyl-jasmonate': { formula: 'C₁₃H₂₀O₃', mass: 224.3, pubchemCid: 5281929 },
  'benzyl-benzoate': { formula: 'C₁₄H₁₂O₂', mass: 212.25, pubchemCid: 2345 },
  linalool: { formula: 'C₁₀H₁₈O', mass: 154.25, pubchemCid: 67179 },
};

const ZNUM: Record<ElementSymbol, number> = { H: 1, C: 6, N: 7, O: 8, Mg: 12 };

type AdjEntry = { to: number; order: number };

function buildAdj(atoms: Atom3D[], bonds: Bond3D[]): AdjEntry[][] {
  const adj: AdjEntry[][] = Array.from({ length: atoms.length }, () => []);
  for (const b of bonds) {
    adj[b.from].push({ to: b.to, order: b.order });
    adj[b.to].push({ to: b.from, order: b.order });
  }
  return adj;
}

function isBondInRing(adj: AdjEntry[][], u: number, v: number): boolean {
  const visited = new Set<number>([u]);
  const queue = [u];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const { to } of adj[cur]) {
      if ((cur === u && to === v) || (cur === v && to === u)) continue;
      if (to === v) return true;
      if (!visited.has(to)) {
        visited.add(to);
        queue.push(to);
      }
    }
  }
  return false;
}

function dihedralDeg(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
): number {
  const b0 = [p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]];
  const b1 = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]];
  const b2 = [p3[0] - p2[0], p3[1] - p2[1], p3[2] - p2[2]];
  const l1 = Math.hypot(b1[0], b1[1], b1[2]);
  const b1n = [b1[0] / l1, b1[1] / l1, b1[2] / l1];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: number[], b: number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const d0 = dot(b0, b1n);
  const d2 = dot(b2, b1n);
  const v = [b0[0] - d0 * b1n[0], b0[1] - d0 * b1n[1], b0[2] - d0 * b1n[2]];
  const w = [b2[0] - d2 * b1n[0], b2[1] - d2 * b1n[1], b2[2] - d2 * b1n[2]];
  return (Math.atan2(dot(cross(b1n, v), w), dot(v, w)) * 180) / Math.PI;
}

function tetrahedralRS(
  atoms: Atom3D[],
  centerIdx: number,
  priorityOrder4: [number, number, number, number],
): 'R' | 'S' {
  const c = atoms[centerIdx].pos;
  const u = priorityOrder4.map((idx) => {
    const p = atoms[idx].pos;
    return [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  });
  const a0 = [u[0][0] - u[3][0], u[0][1] - u[3][1], u[0][2] - u[3][2]];
  const a1 = [u[1][0] - u[3][0], u[1][1] - u[3][1], u[1][2] - u[3][2]];
  const a2 = [u[2][0] - u[3][0], u[2][1] - u[3][1], u[2][2] - u[3][2]];
  const det =
    a0[0] * (a1[1] * a2[2] - a1[2] * a2[1]) -
    a0[1] * (a1[0] * a2[2] - a1[2] * a2[0]) +
    a0[2] * (a1[0] * a2[1] - a1[1] * a2[0]);
  return det < 0 ? 'R' : 'S';
}

interface CipNode {
  z: number;
  childZs: number[];
  children: CipNode[];
}

function buildCipNode(
  atoms: Atom3D[],
  adj: AdjEntry[][],
  idx: number,
  path: number[],
  isPhantom: boolean,
  depth: number,
): CipNode {
  const z = ZNUM[atoms[idx].element];
  if (isPhantom || depth === 0) {
    return { z, childZs: [], children: [] };
  }
  const parent = path[path.length - 2];
  const children: CipNode[] = [];
  for (const { to, order } of adj[idx]) {
    if (to === parent) {
      for (let k = 0; k < order - 1; k++) {
        children.push({ z: ZNUM[atoms[to].element], childZs: [], children: [] });
      }
      continue;
    }
    if (path.includes(to)) {
      for (let k = 0; k < order; k++) {
        children.push({ z: ZNUM[atoms[to].element], childZs: [], children: [] });
      }
    } else {
      children.push(buildCipNode(atoms, adj, to, [...path, to], false, depth - 1));
      for (let k = 0; k < order - 1; k++) {
        children.push({ z: ZNUM[atoms[to].element], childZs: [], children: [] });
      }
    }
  }
  children.sort(compareCipDesc);
  const childZs = children.map((c) => c.z).sort((a, b) => b - a);
  return { z, childZs, children };
}

function compareCipDesc(a: CipNode, b: CipNode): number {
  if (a.z !== b.z) return b.z - a.z;
  const maxZ = Math.max(a.childZs.length, b.childZs.length);
  for (let i = 0; i < maxZ; i++) {
    const az = a.childZs[i] ?? 0;
    const bz = b.childZs[i] ?? 0;
    if (az !== bz) return bz - az;
  }
  const maxC = Math.max(a.children.length, b.children.length);
  for (let i = 0; i < maxC; i++) {
    if (!a.children[i] && !b.children[i]) return 0;
    if (!a.children[i]) return 1;
    if (!b.children[i]) return -1;
    const cmp = compareCipDesc(a.children[i], b.children[i]);
    if (cmp !== 0) return cmp;
  }
  return 0;
}

function verifyCasChecksum(cas: string): boolean {
  if (!/^\d{2,7}-\d{2}-\d$/.test(cas)) return false;
  const digits = cas.replace(/-/g, '');
  const check = Number(digits[digits.length - 1]);
  let sum = 0;
  for (let i = 0; i < digits.length - 1; i++) {
    sum += Number(digits[digits.length - 2 - i]) * (i + 1);
  }
  return sum % 10 === check;
}

describe('Verified Phytochemical 3D Molecule Library (PubChem MMFF94s & RCSB PDB)', () => {
  it('defines all 26 unique real botanical and foundation molecules with verified provenance', () => {
    expect(MOLECULES_LIST.length).toBe(26);
    expect(Object.keys(MOLECULES_BY_ID).length).toBe(26);

    const seenCids = new Set<number>();
    const seenInchiKeys = new Set<string>();
    for (const mol of MOLECULES_LIST) {
      expect(mol.pubchemCid).toBeGreaterThan(0);
      expect(seenCids.has(mol.pubchemCid)).toBe(false);
      seenCids.add(mol.pubchemCid);

      expect(mol.inchiKey).toMatch(/^[A-Z]{14}-[A-Z]{10}-[A-Z]$/);
      expect(seenInchiKeys.has(mol.inchiKey)).toBe(false);
      seenInchiKeys.add(mol.inchiKey);

      expect(verifyCasChecksum(mol.casNumber), `Invalid CAS checksum ${mol.casNumber} on ${mol.id}`).toBe(true);
      expect(mol.smiles.length).toBeGreaterThan(5);
      expect(mol.source3d.length).toBeGreaterThan(5);
    }
  });

  it('matches exact textbook molecular formulas, net charges, PubChem CIDs, and IUPAC molar masses', () => {
    for (const [id, expected] of Object.entries(EXPECTED_FORMULAS)) {
      const mol = MOLECULES_BY_ID[id];
      expect(mol, `Missing molecule ${id}`).toBeDefined();
      expect(mol.formula, `Formula mismatch for ${id}`).toBe(expected.formula);
      expect(mol.pubchemCid, `PubChem CID mismatch for ${id}`).toBe(expected.pubchemCid);
      expect(mol.charge ?? 0, `Net formal charge mismatch for ${id}`).toBe(expected.charge ?? 0);
      expect(Math.abs(mol.molarMass - expected.mass), `Mass mismatch for ${id}`).toBeLessThan(0.03);

      // Sum of atom-level formal charges must equal molecule net charge
      const chargeSum = mol.atoms.reduce((acc, a) => acc + (a.charge ?? 0), 0);
      expect(chargeSum, `Atom charge sum mismatch in ${id}`).toBe(expected.charge ?? 0);
    }
  });

  it('satisfies exact covalent valence, bond-type lengths, sp² planarity, angles, connectivity, and zero steric clashes', () => {
    for (const mol of MOLECULES_LIST) {
      expect(mol.atoms.length).toBeGreaterThan(10);
      expect(mol.microAtoms.length).toBeGreaterThanOrEqual(7);
      expect(mol.bonds.length).toBeGreaterThanOrEqual(mol.atoms.length - 1);

      for (const atom of mol.atoms) {
        expect(Number.isFinite(atom.pos[0])).toBe(true);
        expect(Number.isFinite(atom.pos[1])).toBe(true);
        expect(Number.isFinite(atom.pos[2])).toBe(true);
      }

      const adj = buildAdj(mol.atoms, mol.bonds);
      const bondedPairs = new Set<string>();

      for (const bond of mol.bonds) {
        expect(bond.from).toBeGreaterThanOrEqual(0);
        expect(bond.from).toBeLessThan(mol.atoms.length);
        expect(bond.to).toBeGreaterThanOrEqual(0);
        expect(bond.to).toBeLessThan(mol.atoms.length);
        expect(bond.from).not.toBe(bond.to);

        const atomA = mol.atoms[bond.from];
        const atomB = mol.atoms[bond.to];
        const d = Math.hypot(
          atomA.pos[0] - atomB.pos[0],
          atomA.pos[1] - atomB.pos[1],
          atomA.pos[2] - atomB.pos[2],
        );

        const pair = [atomA.element, atomB.element].sort().join('-');
        let minLen = 1.18;
        let maxLen = 1.6;
        if (pair === 'H-O') {
          minLen = 0.94;
          maxLen = 1.02;
        } else if (pair === 'H-N') {
          minLen = 0.98;
          maxLen = 1.05;
        } else if (pair === 'C-H') {
          minLen = 1.06;
          maxLen = 1.13;
        } else if (pair === 'Mg-N') {
          minLen = 2.0;
          maxLen = 2.22;
        } else if (pair === 'C-O' && bond.order === 2) {
          // Endocyclic aromatic flavylium oxonium C=[O+] has partial aromatic bond order (~1.30 Å),
          // while neutral exocyclic carbonyl C=O lies strictly in [1.19, 1.26] Å.
          const isOxonium =
            (atomA.element === 'O' && (atomA.charge ?? 0) > 0) ||
            (atomB.element === 'O' && (atomB.charge ?? 0) > 0);
          minLen = isOxonium ? 1.27 : 1.19;
          maxLen = isOxonium ? 1.36 : 1.26;
        } else if (pair === 'C-O' && bond.order === 1) {
          minLen = 1.3;
          maxLen = 1.49;
        } else if (pair === 'C-C' && bond.order === 2 && !isBondInRing(adj, bond.from, bond.to)) {
          minLen = 1.32;
          maxLen = 1.38;
        }

        expect(
          d,
          `Unrealistic bond length ${d.toFixed(3)} Å (${pair} order ${bond.order}) in ${mol.id}`,
        ).toBeGreaterThanOrEqual(minLen);
        expect(
          d,
          `Unrealistic bond length ${d.toFixed(3)} Å (${pair} order ${bond.order}) in ${mol.id}`,
        ).toBeLessThanOrEqual(maxLen);

        const lo = Math.min(bond.from, bond.to);
        const hi = Math.max(bond.from, bond.to);
        expect(bondedPairs.has(`${lo}:${hi}`), `Duplicate bond in ${mol.id}`).toBe(false);
        bondedPairs.add(`${lo}:${hi}`);
      }

      // Exact atom-level valence check & sp² planarity & angles
      for (let i = 0; i < mol.atoms.length; i++) {
        const atom = mol.atoms[i];
        const nbs = adj[i];
        const bondOrderSum = nbs.reduce((s, e) => s + e.order, 0);
        const q = atom.charge ?? 0;

        if (atom.element === 'C') {
          expect(bondOrderSum, `Carbon valence error at C${i} in ${mol.id}`).toBe(4);
        } else if (atom.element === 'H') {
          expect(bondOrderSum, `Hydrogen valence error at H${i} in ${mol.id}`).toBe(1);
        } else if (atom.element === 'O') {
          expect(bondOrderSum, `Oxygen valence error at O${i} (q=${q}) in ${mol.id}`).toBe(2 + q);
        } else if (atom.element === 'Mg') {
          expect(bondOrderSum, `Mg coordination error at Mg${i} in ${mol.id}`).toBe(4);
        } else if (atom.element === 'N') {
          const coordinatedToMg = nbs.some((e) => mol.atoms[e.to].element === 'Mg');
          const expectedN = coordinatedToMg ? (q === -1 ? 3 : 4) : 3 + q;
          expect(bondOrderSum, `Nitrogen valence error at N${i} (q=${q}) in ${mol.id}`).toBe(expectedN);
        }

        // Strict sp² planarity check (including aromatic N-H in Indole!)
        const hasMultiple = nbs.some((e) => e.order >= 2);
        const isAromaticPyrroleN = atom.element === 'N' && mol.id === 'indole';
        if ((hasMultiple || isAromaticPyrroleN) && nbs.length === 3) {
          const p0 = atom.pos;
          const us = nbs.map((e) => {
            const p = mol.atoms[e.to].pos;
            const v = [p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]];
            const l = Math.hypot(v[0], v[1], v[2]);
            return [v[0] / l, v[1] / l, v[2] / l];
          });
          const cr = [
            us[0][1] * us[1][2] - us[0][2] * us[1][1],
            us[0][2] * us[1][0] - us[0][0] * us[1][2],
            us[0][0] * us[1][1] - us[0][1] * us[1][0],
          ];
          const crLen = Math.hypot(cr[0], cr[1], cr[2]);
          const oopDeg =
            (Math.asin(
              Math.min(1, Math.abs((cr[0] * us[2][0] + cr[1] * us[2][1] + cr[2] * us[2][2]) / crLen)),
            ) *
              180) /
            Math.PI;
          const coordinatedToMg = nbs.some((e) => mol.atoms[e.to].element === 'Mg');
          // Indole N: strictly planar (<1°); organic MMFF94s sp²: <4.5°;
          // Chlorophyll a exhibits genuine chlorin macrocycle ruffling (<8°) & Mg²⁺ out-of-plane doming (<13°)
          const limit = isAromaticPyrroleN
            ? 1.0
            : mol.id === 'chlorophyll-a'
              ? coordinatedToMg
                ? 13.0
                : 8.0
              : 4.5;
          expect(
            oopDeg,
            `Non-planar sp² center ${atom.element}${i} (${oopDeg.toFixed(2)}°) in ${mol.id}`,
          ).toBeLessThanOrEqual(limit);
        }

        // Bond angles (>= 84° even in strained bicyclo[3.1.1] cyclobutane & MgN4 chlorin)
        const center = atom.pos;
        for (let p = 0; p < nbs.length; p++) {
          for (let qIdx = p + 1; qIdx < nbs.length; qIdx++) {
            const p1 = mol.atoms[nbs[p].to].pos;
            const p2 = mol.atoms[nbs[qIdx].to].pos;
            const v1 = [p1[0] - center[0], p1[1] - center[1], p1[2] - center[2]];
            const v2 = [p2[0] - center[0], p2[1] - center[1], p2[2] - center[2]];
            const cos = Math.max(
              -1,
              Math.min(
                1,
                (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) /
                  (Math.hypot(v1[0], v1[1], v1[2]) * Math.hypot(v2[0], v2[1], v2[2])),
              ),
            );
            const angleDeg = (Math.acos(cos) * 180) / Math.PI;
            expect(
              angleDeg,
              `Collapsed bond angle ${angleDeg.toFixed(1)}° at ${atom.element}${i} in ${mol.id}`,
            ).toBeGreaterThanOrEqual(84);
          }
        }

        // Zero non-bonded steric clashes
        for (let j = i + 1; j < mol.atoms.length; j++) {
          if (bondedPairs.has(`${i}:${j}`)) continue;
          const b = mol.atoms[j];
          const d = Math.hypot(
            atom.pos[0] - b.pos[0],
            atom.pos[1] - b.pos[1],
            atom.pos[2] - b.pos[2],
          );
          const minNonBonded =
            atom.element !== 'H' && b.element !== 'H'
              ? 2.05
              : atom.element === 'H' && b.element === 'H'
                ? 1.6
                : 1.7;
          expect(
            d,
            `Steric clash ${d.toFixed(3)} Å between ${atom.element}${i} and ${b.element}${j} in ${mol.id}`,
          ).toBeGreaterThanOrEqual(minNonBonded);
        }
      }

      // Single connected component
      const visited = new Set<number>([0]);
      const queue = [0];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const nxt of adj[cur]) {
          if (!visited.has(nxt.to)) {
            visited.add(nxt.to);
            queue.push(nxt.to);
          }
        }
      }
      expect(visited.size, `Disconnected molecule graph in ${mol.id}`).toBe(mol.atoms.length);
    }
  });

  it('verifies exact 3D (E)/(Z) alkene stereochemistry directly from atomic coordinates', () => {
    const expectedEZ: Record<string, Array<'E' | 'Z'>> = {
      'beta-ocimene': ['E'],
      geraniol: ['E'],
      'beta-damascenone': ['E'],
      'cinnamyl-alcohol': ['E'],
      crocetin: ['E', 'E', 'E', 'E', 'E', 'E', 'E'],
      lutein: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'],
      'cis-jasmone': ['Z'],
      'methyl-jasmonate': ['Z'],
      'chlorophyll-a': ['E'], // phytyl C2=C3 double bond
    };

    for (const [id, expectedList] of Object.entries(expectedEZ)) {
      const mol = MOLECULES_BY_ID[id];
      const adj = buildAdj(mol.atoms, mol.bonds);
      const found: Array<'E' | 'Z'> = [];

      for (const b of mol.bonds) {
        if (b.order !== 2) continue;
        if (mol.atoms[b.from].element !== 'C' || mol.atoms[b.to].element !== 'C') continue;
        if (isBondInRing(adj, b.from, b.to)) continue;

        const nbsA = adj[b.from].filter((e) => e.to !== b.to).map((e) => e.to);
        const nbsB = adj[b.to].filter((e) => e.to !== b.from).map((e) => e.to);
        if (nbsA.length !== 2 || nbsB.length !== 2) continue;

        const cipA = nbsA.map((nb) => ({
          nb,
          node: buildCipNode(mol.atoms, adj, nb, [b.from, nb], false, 6),
        }));
        const cipB = nbsB.map((nb) => ({
          nb,
          node: buildCipNode(mol.atoms, adj, nb, [b.to, nb], false, 6),
        }));
        if (compareCipDesc(cipA[0].node, cipA[1].node) === 0) continue;
        if (compareCipDesc(cipB[0].node, cipB[1].node) === 0) continue;

        cipA.sort((x, y) => compareCipDesc(x.node, y.node));
        cipB.sort((x, y) => compareCipDesc(x.node, y.node));

        const dih = Math.abs(
          dihedralDeg(
            mol.atoms[cipA[0].nb].pos,
            mol.atoms[b.from].pos,
            mol.atoms[b.to].pos,
            mol.atoms[cipB[0].nb].pos,
          ),
        );
        if (dih > 165) {
          found.push('E');
        } else if (dih < 15) {
          found.push('Z');
        } else {
          throw new Error(`Twisted alkene (${dih.toFixed(1)}°) in ${id}`);
        }
      }

      expect(found, `(E)/(Z) stereochemistry mismatch in ${id}`).toEqual(expectedList);
    }
  });

  it('verifies exact 3D (R)/(S) stereochemistry, ⁴C₁ β-D-glucopyranose chair, and authentic Chlorophyll a chlorin core', () => {
    // 1. β-D-Glucopyranose: authentic ⁴C₁ all-equatorial chair & (2R,3R,4S,5S,6R)
    const glu = MOLECULES_BY_ID['beta-d-glucose'];
    const gluAdj = buildAdj(glu.atoms, glu.bonds);
    const ringO = glu.atoms.findIndex(
      (a, idx) => a.element === 'O' && gluAdj[idx].filter((e) => glu.atoms[e.to].element === 'C').length === 2,
    );
    expect(ringO).toBeGreaterThanOrEqual(0);
    // Walk the 6-membered pyranose ring
    const ring: number[] = [ringO];
    let prev = ringO;
    let cur = gluAdj[ringO][0].to;
    for (let step = 0; step < 5; step++) {
      ring.push(cur);
      const next = gluAdj[cur]
        .map((e) => e.to)
        .find((cand) => {
          if (cand === prev) return false;
          if (cand === ringO && ring.length === 6) return true;
          if (glu.atoms[cand].element !== 'C') return false;
          const hCount = gluAdj[cand].filter((e) => glu.atoms[e.to].element === 'H').length;
          return hCount < 2; // excludes exocyclic -CH2OH
        })!;
      prev = cur;
      cur = next;
    }
    expect(ring.length).toBe(6);

    // Newell ring plane normal
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let k = 0; k < 6; k++) {
      const p1 = glu.atoms[ring[k]].pos;
      const p2 = glu.atoms[ring[(k + 1) % 6]].pos;
      nx += (p1[1] - p2[1]) * (p1[2] + p2[2]);
      ny += (p1[2] - p2[2]) * (p1[0] + p2[0]);
      nz += (p1[0] - p2[0]) * (p1[1] + p2[1]);
    }
    const nl = Math.hypot(nx, ny, nz);
    const nVec = [nx / nl, ny / nl, nz / nl];

    const gluConfigs: Array<'R' | 'S'> = [];
    for (const cIdx of ring.slice(1)) {
      const heavySub = gluAdj[cIdx].find(
        (e) => !ring.includes(e.to) && glu.atoms[e.to].element !== 'H',
      )!.to;
      const hSub = gluAdj[cIdx].find(
        (e) => !ring.includes(e.to) && glu.atoms[e.to].element === 'H',
      )!.to;

      const angleToNormal = (target: number) => {
        const a = glu.atoms[cIdx].pos;
        const b = glu.atoms[target].pos;
        const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const vl = Math.hypot(v[0], v[1], v[2]);
        const c = Math.abs((v[0] * nVec[0] + v[1] * nVec[1] + v[2] * nVec[2]) / vl);
        return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
      };
      // All 5 heavy substituents equatorial (> 55°), all 5 ring H's axial (< 20°)
      expect(angleToNormal(heavySub)).toBeGreaterThan(55);
      expect(angleToNormal(hSub)).toBeLessThan(20);

      const ranked = gluAdj[cIdx]
        .map((e) => ({
          nb: e.to,
          node: buildCipNode(glu.atoms, gluAdj, e.to, [cIdx, e.to], false, 6),
        }))
        .sort((x, y) => compareCipDesc(x.node, y.node));
      gluConfigs.push(
        tetrahedralRS(glu.atoms, cIdx, [
          ranked[0].nb,
          ranked[1].nb,
          ranked[2].nb,
          ranked[3].nb,
        ]),
      );
    }
    expect(gluConfigs.filter((c) => c === 'R').length).toBe(3);
    expect(gluConfigs.filter((c) => c === 'S').length).toBe(2);

    // 2. Single-center & two-center CIP R/S verification: Citronellol (3S), Linalool (3S), Methyl Jasmonate (1R,2R)
    const checkBfsRS = (molId: string, expectedSorted: Array<'R' | 'S'>) => {
      const mol = MOLECULES_BY_ID[molId];
      const adj = buildAdj(mol.atoms, mol.bonds);
      const cfgs: Array<'R' | 'S'> = [];
      for (let i = 0; i < mol.atoms.length; i++) {
        if (mol.atoms[i].element !== 'C' || adj[i].length !== 4) continue;
        if (adj[i].some((e) => e.order !== 1)) continue;
        const ranked = adj[i]
          .map((e) => ({
            nb: e.to,
            node: buildCipNode(mol.atoms, adj, e.to, [i, e.to], false, 6),
          }))
          .sort((x, y) => compareCipDesc(x.node, y.node));
        let allDistinct = true;
        for (let k = 0; k < 3; k++) {
          if (compareCipDesc(ranked[k].node, ranked[k + 1].node) === 0) allDistinct = false;
        }
        if (!allDistinct) continue;
        cfgs.push(
          tetrahedralRS(mol.atoms, i, [
            ranked[0].nb,
            ranked[1].nb,
            ranked[2].nb,
            ranked[3].nb,
          ]),
        );
      }
      expect(cfgs.sort(), `Chirality mismatch for ${molId}`).toEqual([...expectedSorted].sort());
    };

    checkBfsRS('citronellol', ['S']);
    checkBfsRS('linalool', ['S']);
    checkBfsRS('methyl-jasmonate', ['R', 'R']);

    // 3. (+)-α-Pinene exact (1R,5R) bridgehead verification
    const pin = MOLECULES_BY_ID['alpha-pinene'];
    const pinAdj = buildAdj(pin.atoms, pin.bonds);
    const dbl = pin.bonds.find((b) => b.order === 2)!;
    const c2 =
      pinAdj[dbl.from].filter((e) => pin.atoms[e.to].element === 'C').length === 3
        ? dbl.from
        : dbl.to;
    const c6 = pin.atoms.findIndex(
      (a, idx) =>
        a.element === 'C' && pinAdj[idx].filter((e) => pin.atoms[e.to].element === 'C').length === 4,
    );
    const bridgeheads = pinAdj[c6]
      .map((e) => e.to)
      .filter((idx) => pinAdj[idx].filter((e) => pin.atoms[e.to].element === 'C').length === 3);
    const c1 = bridgeheads.find((idx) => pinAdj[idx].some((e) => e.to === c2))!;
    const c5 = bridgeheads.find((idx) => idx !== c1)!;
    const c7 = pinAdj[c1].find((e) => e.to !== c6 && pinAdj[e.to].some((x) => x.to === c5))!.to;
    const c4 = pinAdj[c5].find(
      (e) => pin.atoms[e.to].element === 'C' && e.to !== c6 && e.to !== c7,
    )!.to;
    const h1 = pinAdj[c1].find((e) => pin.atoms[e.to].element === 'H')!.to;
    const h5 = pinAdj[c5].find((e) => pin.atoms[e.to].element === 'H')!.to;
    expect(tetrahedralRS(pin.atoms, c1, [c6, c2, c7, h1])).toBe('R');
    expect(tetrahedralRS(pin.atoms, c5, [c6, c7, c4, h5])).toBe('R');

    // 4. Lutein exact (3R,3'R,6'R) verification
    const lut = MOLECULES_BY_ID.lutein;
    const lutAdj = buildAdj(lut.atoms, lut.bonds);
    const c3Centers = lut.atoms
      .map((a, idx) => ({ a, idx }))
      .filter(
        ({ a, idx }) =>
          a.element === 'C' && lutAdj[idx].some((e) => lut.atoms[e.to].element === 'O'),
      );
    expect(c3Centers.length).toBe(2);
    for (const { idx } of c3Centers) {
      const oNb = lutAdj[idx].find((e) => lut.atoms[e.to].element === 'O')!.to;
      const hNb = lutAdj[idx].find((e) => lut.atoms[e.to].element === 'H')!.to;
      const cNbs = lutAdj[idx].filter((e) => lut.atoms[e.to].element === 'C').map((e) => e.to);
      expect(cNbs.length).toBe(2);
      // Determine whether this is the ε-ring C3' (adjacent to sp² C4'=C5') or β-ring C3 (both neighbors sp³ CH2):
      const sp2Nb = cNbs.find((nb) => lutAdj[nb].some((e) => e.order === 2));
      if (sp2Nb !== undefined) {
        // ε-ring C3': exact CIP order is -OH > C4'(=C5') > C2'(CH2-C1'Me2) > H
        const sp3Nb = cNbs.find((nb) => nb !== sp2Nb)!;
        expect(tetrahedralRS(lut.atoms, idx, [oNb, sp2Nb, sp3Nb, hNb])).toBe('R');
      } else {
        // β-ring C3: exact CIP order is -OH > C2(-C1Me2) > C4(-C5Me=C6) > H
        // (C1 has [C6, Me, Me] vs C5 [C6, Me, phantom-C6] => C1 beats C5!)
        const c2Nb = cNbs.find((nb) =>
          lutAdj[nb].some(
            (e) =>
              e.to !== idx &&
              lut.atoms[e.to].element === 'C' &&
              lutAdj[e.to].filter((x) => lut.atoms[x.to].element === 'C').length === 4,
          ),
        )!;
        const c4Nb = cNbs.find((nb) => nb !== c2Nb)!;
        expect(tetrahedralRS(lut.atoms, idx, [oNb, c2Nb, c4Nb, hNb])).toBe('R');
      }
    }
    const c6p = lut.atoms.findIndex(
      (a, idx) =>
        a.element === 'C' &&
        lutAdj[idx].length === 4 &&
        lutAdj[idx].filter((e) => lut.atoms[e.to].element === 'C').length === 3 &&
        lutAdj[idx].filter((e) => lut.atoms[e.to].element === 'H').length === 1,
    );
    expect(c6p).toBeGreaterThanOrEqual(0);
    const c6pCNbs = lutAdj[c6p].filter((e) => lut.atoms[e.to].element === 'C').map((e) => e.to);
    const c1p = c6pCNbs.find((nb) => lutAdj[nb].filter((e) => lut.atoms[e.to].element === 'C').length === 4)!;
    const c5p = c6pCNbs.find((nb) => lutAdj[nb].filter((e) => lut.atoms[e.to].element === 'C').length === 3)!;
    const c7p = c6pCNbs.find((nb) => nb !== c1p && nb !== c5p)!;
    const h6p = lutAdj[c6p].find((e) => lut.atoms[e.to].element === 'H')!.to;
    expect(tetrahedralRS(lut.atoms, c6p, [c5p, c1p, c7p, h6p])).toBe('R');

    // 5. Authentic Chlorophyll a chlorin core (NOT porphyrin!):
    // Must contain Mg2+ coordinated to 4 nitrogens, a reduced dihydropyrrole C-C single bond, and 5 oxygen atoms (ketone + 2 esters)
    const chla = MOLECULES_BY_ID['chlorophyll-a'];
    const chlaAdj = buildAdj(chla.atoms, chla.bonds);
    const mgIdx = chla.atoms.findIndex((a) => a.element === 'Mg');
    expect(mgIdx).toBeGreaterThanOrEqual(0);
    expect(chla.atoms[mgIdx].charge).toBe(2);
    const nCoords = chlaAdj[mgIdx].map((e) => e.to);
    expect(nCoords.length).toBe(4);
    expect(nCoords.every((idx) => chla.atoms[idx].element === 'N')).toBe(true);
    expect(nCoords.filter((idx) => chla.atoms[idx].charge === -1).length).toBe(2);

    // Verify exactly 1 of the 4 pyrrole rings is reduced (sp³-sp³ dihydropyrrole = chlorin, NOT porphyrin!)
    let reducedPyrroleCount = 0;
    for (const nIdx of nCoords) {
      const cAlphas = chlaAdj[nIdx].filter((e) => chla.atoms[e.to].element === 'C').map((e) => e.to);
      expect(cAlphas.length).toBe(2);
      // Find the two C-beta atoms bridging cAlphas[0] and cAlphas[1] in the 5-ring
      const cb0s = chlaAdj[cAlphas[0]].filter((e) => chla.atoms[e.to].element === 'C').map((e) => e.to);
      const cb1s = chlaAdj[cAlphas[1]].filter((e) => chla.atoms[e.to].element === 'C').map((e) => e.to);
      for (const b0 of cb0s) {
        for (const b1 of cb1s) {
          const edge = chlaAdj[b0].find((e) => e.to === b1);
          if (edge && edge.order === 1 && chlaAdj[b0].length === 4 && chlaAdj[b1].length === 4) {
            reducedPyrroleCount++;
          }
        }
      }
    }
    expect(reducedPyrroleCount).toBe(1);
  });

  it('links all 6 Iranian flower species to valid, distinct signature molecules', () => {
    expect(FLOWERS.length).toBe(6);
    const bits = FLOWERS.reduce((acc, f) => acc | f.bit, 0);
    expect(bits).toBe(0b111111);
    const allFlowerMols = new Set<string>();
    for (const f of FLOWERS) {
      expect(f.moleculeIds.length).toBe(4);
      for (const mId of f.moleculeIds) {
        expect(MOLECULES_BY_ID[mId], `Missing molecule ${mId} on ${f.id}`).toBeDefined();
        expect(allFlowerMols.has(mId), `Duplicate flower molecule ${mId}`).toBe(false);
        allFlowerMols.add(mId);
      }
    }
    expect(allFlowerMols.size).toBe(24);
  });
});
