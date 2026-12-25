import type { Atom3D, Bond3D, ElementSymbol } from '../types/chemistry';
import type { VerifiedConformerRecord } from './conformerData';

export interface BuiltMoleculeGeometry {
  atoms: Atom3D[];
  bonds: Bond3D[];
  microAtoms: Atom3D[];
  microBonds: Bond3D[];
  counts: Partial<Record<ElementSymbol, number>>;
  netCharge: number;
  radius: number;
}

/**
 * Materializes a verified 3D molecular conformer (PubChem MMFF94s / RCSB PDB CCD)
 * into centroid-centered full-atom and heavy-atom skeletal geometries, preserving
 * exact covalent distances, angles, formal charges, and stereochemistry.
 */
export function buildMoleculeFromConformer(
  record: VerifiedConformerRecord,
): BuiltMoleculeGeometry {
  const n = record.atoms.length;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const a of record.atoms) {
    cx += a[1];
    cy += a[2];
    cz += a[3];
  }
  cx /= n;
  cy /= n;
  cz /= n;

  const atoms: Atom3D[] = [];
  const counts: Partial<Record<ElementSymbol, number>> = {};
  let netCharge = 0;
  let maxR = 0.5;

  for (const a of record.atoms) {
    const el = a[0];
    const px = a[1] - cx;
    const py = a[2] - cy;
    const pz = a[3] - cz;
    const charge = a.length >= 5 ? a[4] : undefined;
    const r = Math.hypot(px, py, pz);
    if (r > maxR) maxR = r;

    const atom: Atom3D = { element: el, pos: [px, py, pz] };
    if (charge !== undefined && charge !== 0) {
      atom.charge = charge;
      netCharge += charge;
    }
    atoms.push(atom);
    counts[el] = (counts[el] ?? 0) + 1;
  }

  const bonds: Bond3D[] = record.bonds.map(([from, to, order]) => ({
    from,
    to,
    order,
  }));

  // Build heavy-atom skeletal subset (all non-H atoms, centered independently for instanced bouquet rendering)
  const heavyMap = new Map<number, number>();
  const microAtoms: Atom3D[] = [];
  let hcx = 0;
  let hcy = 0;
  let hcz = 0;

  atoms.forEach((a, idx) => {
    if (a.element !== 'H') {
      heavyMap.set(idx, microAtoms.length);
      const ma: Atom3D = { element: a.element, pos: [a.pos[0], a.pos[1], a.pos[2]] };
      if (a.charge !== undefined) ma.charge = a.charge;
      microAtoms.push(ma);
      hcx += a.pos[0];
      hcy += a.pos[1];
      hcz += a.pos[2];
    }
  });

  if (microAtoms.length > 0) {
    hcx /= microAtoms.length;
    hcy /= microAtoms.length;
    hcz /= microAtoms.length;
    for (const ma of microAtoms) {
      ma.pos = [ma.pos[0] - hcx, ma.pos[1] - hcy, ma.pos[2] - hcz];
    }
  }

  const microBonds: Bond3D[] = [];
  for (const b of bonds) {
    const mf = heavyMap.get(b.from);
    const mt = heavyMap.get(b.to);
    if (mf !== undefined && mt !== undefined) {
      microBonds.push({ from: mf, to: mt, order: b.order });
    }
  }

  return {
    atoms,
    bonds,
    microAtoms,
    microBonds,
    counts,
    netCharge,
    radius: maxR,
  };
}
