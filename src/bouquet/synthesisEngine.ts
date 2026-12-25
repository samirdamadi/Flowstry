import * as THREE from 'three';
import { FLOWERS_BY_ID } from '../chemistry/flowers';
import { FOUNDATION_MOLECULE_IDS, MOLECULES_BY_ID } from '../chemistry/molecules';
import type {
  AnatomicalZone,
  FlowerId,
  MolecularUnitPlan,
  SynthesisPlan,
  SynthesisStep,
  VeilSurfaceReveal,
} from '../types/chemistry';
import { createRng, fingerprintNumbers, hashInts, randRange } from '../utils/prng';
import { getBouquetBlueprint } from './blueprints';
import {
  buildFlowerHead,
  buildStemAndLeavesGeometry,
  frameFromDirection,
  type SurfaceDockPoint,
} from './petalGeometry';

/** World-space origin of the 3D Hero Active Molecule Synthesis Emitter (balanced across desktop & portrait viewports). */
export const HERO_EMITTER_POS: [number, number, number] = [-1.92, 2.48, 1.25];

/**
 * Assign each surface dock point on a flower head to one of that flower's 4 real signature molecules
 * based on anatomical zone (e.g., Lutein -> Narges corona, Crocetin -> Saffron stigmas, Anthocyanins -> Petals!).
 */
function pickMoleculeForFlowerDock(
  flowerId: FlowerId,
  dock: SurfaceDockPoint,
  dockIndex: number,
): string {
  const molIds = FLOWERS_BY_ID[flowerId].moleculeIds;
  // Filter molecules whose natural targetZone matches this dock point's anatomical zone
  const matching = molIds.filter((id) => MOLECULES_BY_ID[id].targetZone === dock.zone);
  if (matching.length > 0) {
    return matching[dockIndex % matching.length];
  }
  // Fallback: map core/accent gracefully to role === 'accent' or last molecule
  const accent = molIds.find((id) => MOLECULES_BY_ID[id].role === 'accent');
  return accent ?? molIds[dockIndex % molIds.length];
}

/** Choose ideal micro-molecule visual scale based on molecule bounding radius so petals stay lush & crisp. */
function baseMicroScaleForMolecule(moleculeId: string): number {
  const mol = MOLECULES_BY_ID[moleculeId];
  // Normalize physical radius so large carotenoids (Lutein/Crocetin) & small lactones (Tulipalin A) look bold & jewel-like!
  const targetWorldRadius =
    mol.targetZone === 'stem'
      ? 0.132
      : mol.targetZone === 'leaf'
        ? 0.215
        : mol.targetZone === 'stigma'
          ? 0.118
          : 0.152;
  return targetWorldRadius / Math.max(1.5, mol.radius);
}

/**
 * Compile a complete, 100% deterministic, GPU-ready SynthesisPlan for any combination mask in [1..63].
 * Includes ordered molecular chapters, exact flight trajectories, arrival timestamps, and surface reveal windows.
 */
export function buildSynthesisPlan(rawMask: number): SynthesisPlan {
  const mask = rawMask & 0x3f;
  const blueprint = getBouquetBlueprint(mask);
  const rng = createRng(hashInts(0x7f4a7c15, mask));

  // Cache local flower head dock templates once per flower species during plan compilation
  const headDockCache = new Map<FlowerId, SurfaceDockPoint[]>();
  for (const fId of blueprint.selectedFlowers) {
    const head = buildFlowerHead(fId);
    headDockCache.set(fId, head.dockPoints);
    // Dispose temporary geometries created during plan sampling (3D renderers build cached GPU meshes)
    head.parts.forEach((p) => p.geometry.dispose());
  }

  // Ordered sequence of synthesis steps:
  // 1. Foundation: beta-D-Glucopyranose (Stems) -> Chlorophyll a (Leaves)
  // 2. Selected flowers ordered from structural/tallest to delicate accent sprays,
  //    each showcasing its 4 authentic molecules in sequence!
  const orderedSpecies = [...blueprint.selectedFlowers].sort((a, b) => {
    const diff = FLOWERS_BY_ID[b].tierWeight - FLOWERS_BY_ID[a].tierWeight;
    if (Math.abs(diff) > 1e-4) return diff;
    return FLOWERS_BY_ID[a].bit - FLOWERS_BY_ID[b].bit;
  });

  interface PendingStep {
    moleculeId: string;
    flowerId: FlowerId | 'foundation';
    docks: Array<{
      stemIndex: number;
      zone: AnatomicalZone;
      pos: [number, number, number];
      quat: [number, number, number, number];
      uTip: number;
      scaleFactor: number;
    }>;
  }

  const pendingSteps: PendingStep[] = [];
  const stepMap = new Map<string, PendingStep>();

  const registerStep = (flowerId: FlowerId | 'foundation', moleculeId: string): PendingStep => {
    const key = `${flowerId}::${moleculeId}`;
    let st = stepMap.get(key);
    if (!st) {
      st = { moleculeId, flowerId, docks: [] };
      stepMap.set(key, st);
      pendingSteps.push(st);
    }
    return st;
  };

  // Register foundation steps first
  const glucoseStep = registerStep('foundation', FOUNDATION_MOLECULE_IDS[0]);
  const chlorophyllStep = registerStep('foundation', FOUNDATION_MOLECULE_IDS[1]);

  // Register flower steps in canonical order
  for (const fId of orderedSpecies) {
    for (const mId of FLOWERS_BY_ID[fId].moleculeIds) {
      registerStep(fId, mId);
    }
  }

  // Populate docks from every stem & flower head in the blueprint
  for (const stem of blueprint.stems) {
    const { stemGeometry, leafGeometry, stemDocks, leafDocks } =
      buildStemAndLeavesGeometry(stem);
    stemGeometry.dispose();
    leafGeometry.dispose();

    for (const sd of stemDocks) {
      glucoseStep.docks.push({
        stemIndex: stem.stemIndex,
        zone: 'stem',
        pos: sd.pos,
        quat: sd.quat,
        uTip: sd.uTip,
        scaleFactor: sd.scaleFactor,
      });
    }
    for (const ld of leafDocks) {
      chlorophyllStep.docks.push({
        stemIndex: stem.stemIndex,
        zone: 'leaf',
        pos: ld.pos,
        quat: ld.quat,
        uTip: ld.uTip,
        scaleFactor: ld.scaleFactor,
      });
    }

    // Transform local flower-head dock points into world bouquet coordinates
    const headPos = new THREE.Vector3(...stem.headPos);
    const headDir = new THREE.Vector3(...stem.headDir);
    const headQuat = frameFromDirection(headDir, stem.roll);
    const headMat = new THREE.Matrix4().compose(
      headPos,
      headQuat,
      new THREE.Vector3(stem.scale, stem.scale, stem.scale),
    );

    const localDocks = headDockCache.get(stem.flowerId) ?? [];
    for (let di = 0; di < localDocks.length; di++) {
      const ld = localDocks[di];
      const molId = pickMoleculeForFlowerDock(stem.flowerId, ld, di + stem.stemIndex);
      const targetStep = registerStep(stem.flowerId, molId);

      const worldPos = new THREE.Vector3(...ld.pos).applyMatrix4(headMat);
      const localQ = new THREE.Quaternion(...ld.quat);
      const worldQ = headQuat.clone().multiply(localQ).normalize();

      targetStep.docks.push({
        stemIndex: stem.stemIndex,
        zone: ld.zone,
        pos: [worldPos.x, worldPos.y, worldPos.z],
        quat: [worldQ.x, worldQ.y, worldQ.z, worldQ.w],
        uTip: ld.uTip,
        scaleFactor: ld.scaleFactor * stem.scale,
      });
    }
  }

  // Keep only steps that actually have dock points (guaranteeing zero empty dead-time steps!)
  const activePending = pendingSteps.filter((s) => s.docks.length > 0);

  // Allocate normalized timeline intervals [tStart, tEnd] weighted gently by step size
  // so every molecule has generous spotlight time to be admired & read by the user!
  const weights = activePending.map((s) => 1.0 + Math.sqrt(s.docks.length) * 0.14);
  const weightSum = weights.reduce((a, b) => a + b, 0);

  const steps: SynthesisStep[] = [];
  const units: MolecularUnitPlan[] = [];
  const revealWindowMap = new Map<string, VeilSurfaceReveal>();

  let tCursor = 0;
  let totalMicroAtoms = 0;
  let totalMicroBonds = 0;
  const fpValues: number[] = [mask, activePending.length];

  const colorA = new THREE.Color();
  const colorB = new THREE.Color();
  const colorMix = new THREE.Color();

  for (let si = 0; si < activePending.length; si++) {
    const ps = activePending[si];
    const mol = MOLECULES_BY_ID[ps.moleculeId];
    const span = weights[si] / weightSum;
    const tStart = tCursor;
    const tEnd = si === activePending.length - 1 ? 1.0 : tCursor + span;
    tCursor = tEnd;

    // Sort docks cleanly from base to tip so molecules visually blossom outward!
    ps.docks.sort((a, b) => a.uTip - b.uTip || a.stemIndex - b.stemIndex);

    // Compute spatial center of this step's targets for Hero emitter & visual beam
    let tx = 0;
    let ty = 0;
    let tz = 0;
    for (const d of ps.docks) {
      tx += d.pos[0];
      ty += d.pos[1];
      tz += d.pos[2];
    }
    tx /= ps.docks.length;
    ty /= ps.docks.length;
    tz /= ps.docks.length;

    const flowerName =
      ps.flowerId === 'foundation'
        ? 'پایه ساختاری و کلروفیل'
        : FLOWERS_BY_ID[ps.flowerId].nameFa;

    steps.push({
      index: si,
      moleculeId: ps.moleculeId,
      flowerId: ps.flowerId,
      titleFa: mol.nameFa,
      subtitleFa: `${flowerName} · ${mol.roleFa}`,
      tStart,
      tEnd,
      color: mol.botanicalColor,
      unitCount: ps.docks.length,
      targetCenter: [tx, ty, tz],
    });

    // Reserve first 14% of step for Hero Molecule presentation before stream bursts out,
    // and ensure final unit lands neatly at tEnd!
    const launchWindowStart = tStart + span * 0.12;
    const flightDuration = span * 0.42;
    const launchSpan = Math.max(0.001, tEnd - flightDuration - launchWindowStart);

    const baseScale = baseMicroScaleForMolecule(ps.moleculeId);
    colorA.set(mol.botanicalColor);
    colorB.set(mol.secondaryColor);

    for (let ui = 0; ui < ps.docks.length; ui++) {
      const dk = ps.docks[ui];
      const frac = ps.docks.length <= 1 ? 0.5 : ui / (ps.docks.length - 1);
      const tLaunch = launchWindowStart + frac * launchSpan;
      const tDock = Math.min(tEnd, tLaunch + flightDuration);

      // Compute elegant arched helical flight control point from Hero Emitter -> Target Dock
      const ePos = HERO_EMITTER_POS;
      const midX = (ePos[0] + dk.pos[0]) * 0.5;
      const midY = Math.max(ePos[1], dk.pos[1]) + 0.55 + randRange(rng, 0.05, 0.55);
      const midZ = (ePos[2] + dk.pos[2]) * 0.5;
      const swirlAng = randRange(rng, 0, Math.PI * 2);
      const swirlR = randRange(rng, 0.25, 0.72);
      const ctrlPos: [number, number, number] = [
        midX + Math.cos(swirlAng) * swirlR,
        midY,
        midZ + Math.sin(swirlAng) * swirlR,
      ];

      // Subtle botanical gradient color blend from base to tip
      colorMix.copy(colorA).lerp(colorB, dk.uTip * 0.65);

      const spinAxis = new THREE.Vector3(
        randRange(rng, -1, 1),
        randRange(rng, -1, 1),
        randRange(rng, -1, 1),
      ).normalize();

      const unitScale = baseScale * dk.scaleFactor * randRange(rng, 0.9, 1.12);

      units.push({
        unitIndex: units.length,
        moleculeId: ps.moleculeId,
        flowerId: ps.flowerId,
        stemIndex: dk.stemIndex,
        zone: dk.zone,
        stepIndex: si,
        emitPos: [...ePos],
        ctrlPos,
        targetPos: dk.pos,
        targetQuat: dk.quat,
        spinAxis: [spinAxis.x, spinAxis.y, spinAxis.z],
        scale: unitScale,
        tLaunch,
        tDock,
        botanicalColor: `#${colorMix.getHexString()}`,
        emissiveBoost: mol.role === 'pigment' || mol.role === 'accent' ? 1.25 : 1.08,
      });

      totalMicroAtoms += mol.microAtoms.length;
      totalMicroBonds += mol.microBonds.length;

      // Track veil reveal window per (stemIndex, zone)
      if (ps.flowerId !== 'foundation') {
        const rk = `${dk.stemIndex}::${dk.zone}`;
        const existing = revealWindowMap.get(rk);
        if (!existing) {
          revealWindowMap.set(rk, {
            stemIndex: dk.stemIndex,
            flowerId: ps.flowerId,
            zone: dk.zone,
            tStart: tLaunch + flightDuration * 0.35,
            tEnd: tDock,
          });
        } else {
          existing.tStart = Math.min(existing.tStart, tLaunch + flightDuration * 0.35);
          existing.tEnd = Math.max(existing.tEnd, tDock);
        }
      }

      if (ui % 5 === 0) {
        fpValues.push(dk.pos[0], dk.pos[1], dk.pos[2], tDock);
      }
    }
  }

  // Natural real-time playback duration scales smoothly with molecule count (~18s for 1 flower -> ~46s for 6 flowers)
  const totalDurationSeconds = Math.round((14 + steps.length * 1.45) * 10) / 10;
  const uniqueMoleculeIds = Array.from(new Set(steps.map((s) => s.moleculeId)));
  const fingerprint = `${blueprint.signature}-${fingerprintNumbers(fpValues).slice(0, 4)}`;

  return {
    mask,
    blueprint,
    steps,
    units,
    totalDurationSeconds,
    totalMicroAtoms,
    totalMicroBonds,
    uniqueMoleculeIds,
    revealWindows: Array.from(revealWindowMap.values()),
    fingerprint,
  };
}

/**
 * Compute-Once Memoized Synthesis Plan Cache.
 * Any previously computed combination replays instantly with zero recomputation!
 */
const SYNTHESIS_PLAN_CACHE = new Map<number, SynthesisPlan>();

export function getOrBuildSynthesisPlan(mask: number): {
  plan: SynthesisPlan;
  fromCache: boolean;
} {
  const clamped = mask & 0x3f;
  const cached = SYNTHESIS_PLAN_CACHE.get(clamped);
  if (cached) {
    return { plan: cached, fromCache: true };
  }
  const built = buildSynthesisPlan(clamped);
  SYNTHESIS_PLAN_CACHE.set(clamped, built);
  return { plan: built, fromCache: false };
}

export function clearSynthesisPlanCache(): void {
  SYNTHESIS_PLAN_CACHE.clear();
}

export function getCachedCombinationCount(): number {
  return SYNTHESIS_PLAN_CACHE.size;
}

/** Find the currently active SynthesisStep for a given normalized progress in [0, 1]. */
export function getActiveStepAtProgress(
  plan: SynthesisPlan,
  progress: number,
): SynthesisStep | null {
  if (plan.steps.length === 0) return null;
  const p = Math.max(0, Math.min(1, progress));
  for (let i = 0; i < plan.steps.length; i++) {
    const st = plan.steps[i];
    if (p >= st.tStart && p < st.tEnd) return st;
  }
  return plan.steps[plan.steps.length - 1];
}
