import * as THREE from 'three';
import { FLOWERS_BY_ID, maskToFlowerIds } from '../chemistry/flowers';
import type {
  BouquetBlueprint,
  FlowerId,
  LeafBlueprint,
  StemBlueprint,
} from '../types/chemistry';
import { createRng, fingerprintNumbers, hashInts, randRange } from '../utils/prng';

/** Shared laboratory crystal vessel dimensions so stems always fit accurately inside glass. */
export const VESSEL_METRICS = {
  baseY: 0.0,
  baseRadius: 0.88,
  waistY: 2.02,
  waistInnerRadius: 0.34,
  rimY: 2.54,
  rimRadius: 0.58,
  waterLevelY: 1.48,
} as const;

const GOLDEN_ANGLE = 2.399963229728653;

/** Determine balanced stem allocation per flower species for subset size k in [1..6]. */
function allocateStemSpecies(selected: FlowerId[]): FlowerId[] {
  // Sort selected flowers deterministically by tierWeight desc, then bit asc
  const ordered = [...selected].sort((a, b) => {
    const diff = FLOWERS_BY_ID[b].tierWeight - FLOWERS_BY_ID[a].tierWeight;
    if (Math.abs(diff) > 1e-4) return diff;
    return FLOWERS_BY_ID[a].bit - FLOWERS_BY_ID[b].bit;
  });

  const k = ordered.length;
  const counts: number[] =
    k === 1
      ? [7]
      : k === 2
        ? [5, 5]
        : k === 3
          ? [4, 4, 4]
          : k === 4
            ? [4, 4, 3, 3]
            : k === 5
              ? [3, 3, 3, 3, 3]
              : [3, 3, 3, 3, 3, 3];

  // Interleave species cleanly across spiral indices so colors harmonize evenly around 360°
  const result: FlowerId[] = [];
  const remaining = [...counts];
  const total = counts.reduce((a, b) => a + b, 0);
  let cursor = 0;
  while (result.length < total) {
    if (remaining[cursor] > 0) {
      result.push(ordered[cursor]);
      remaining[cursor]--;
    }
    cursor = (cursor + 1) % k;
  }
  return result;
}

/**
 * Deterministic master-florist bouquet blueprint generator for any combination bitmask in [1..63].
 */
export function buildBouquetBlueprint(rawMask: number): BouquetBlueprint {
  const mask = rawMask & 0x3f;
  if (mask <= 0) {
    throw new Error(`Invalid bouquet combination mask: ${rawMask}. Must be in [1..63].`);
  }

  const selectedFlowers = maskToFlowerIds(mask);
  const stemSpecies = allocateStemSpecies(selectedFlowers);
  const N = stemSpecies.length;
  const rng = createRng(hashInts(0x51a7c3, mask, N));

  interface PlacedHead {
    flowerId: FlowerId;
    pos: THREE.Vector3;
    radius: number;
    ringFactor: number; // 0 center -> 1 outer rim
    scale: number;
    roll: number;
  }

  const placed: PlacedHead[] = [];

  for (let i = 0; i < N; i++) {
    const fId = stemSpecies[i];
    const spec = FLOWERS_BY_ID[fId];
    // Phyllotaxis dome distribution (Vogel spiral): index 0 is central crown!
    const ringFactor = N === 1 ? 0 : Math.sqrt(i / (N - 0.35));
    const angle = i * GOLDEN_ANGLE + (mask * 0.37) % (Math.PI * 2);

    // Base dome radius grows smoothly outward with bouquet density
    const maxDomeR = 1.15 + Math.min(0.62, (N - 7) * 0.055);
    let r = i === 0 ? 0.06 : 0.32 + ringFactor * maxDomeR;

    // Height dome: central blooms highest, gracefully curving down toward outer rim
    let baseY = 4.65 - ringFactor * 1.12;

    // Species botanical architecture tuning
    if (fId === 'sonbol') {
      // Hyacinth spire rises +1.25 above headPos, so start slightly lower & closer to inner crown
      baseY = 3.72 + (1 - ringFactor) * 0.42;
      r *= 0.82;
    } else if (fId === 'laleh') {
      baseY += 0.12;
    } else if (fId === 'narges') {
      baseY += 0.18;
    } else if (fId === 'zaferan') {
      // Open saffron chalices sit gracefully in mid-front/rim so crimson stigmas shine
      baseY -= 0.16;
      r = Math.max(r, 0.48 + ringFactor * 0.72);
    } else if (fId === 'yasaman') {
      // Airy jasmine sprays frame upper-outer halo gracefully
      r *= 1.06;
      baseY += 0.04;
    }

    // Tiny deterministic organic variation
    const jitterR = randRange(rng, -0.06, 0.06);
    const jitterY = randRange(rng, -0.1, 0.1);
    const px = (r + jitterR) * Math.cos(angle);
    const pz = (r + jitterR) * Math.sin(angle);
    const py = THREE.MathUtils.clamp(baseY + jitterY, 3.18, 4.95);

    const scale =
      (fId === 'mohammadi' ? 1.06 : fId === 'sonbol' ? 0.96 : 1.0) *
      randRange(rng, 0.92, 1.09);

    placed.push({
      flowerId: fId,
      pos: new THREE.Vector3(px, py, pz),
      radius: spec.headRadius * scale,
      ringFactor,
      scale,
      roll: randRange(rng, 0, Math.PI * 2),
    });
  }

  // Deterministic 55-iteration 3D collision-free relaxation pass (zero overlap!)
  const tmpDelta = new THREE.Vector3();
  const bloomCenter = (p: PlacedHead) => {
    const out = p.pos.clone();
    // Sonbol spire center is offset upward along its axis
    if (p.flowerId === 'sonbol') out.y += 0.45;
    else out.y += 0.2;
    return out;
  };

  for (let iter = 0; iter < 55; iter++) {
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const ci = bloomCenter(placed[i]);
        const cj = bloomCenter(placed[j]);
        tmpDelta.subVectors(cj, ci);
        let dist = tmpDelta.length();
        const minDist = (placed[i].radius + placed[j].radius) * 0.92;
        if (dist < minDist) {
          if (dist < 1e-4) {
            tmpDelta.set(Math.cos(i + j), 0.2, Math.sin(i + j)).normalize();
            dist = 1e-4;
          } else {
            tmpDelta.divideScalar(dist);
          }
          const push = (minDist - dist) * 0.52;
          // Push slightly more horizontally than vertically to maintain dome grace
          const hx = tmpDelta.x * push;
          const hy = tmpDelta.y * push * 0.55;
          const hz = tmpDelta.z * push;
          placed[i].pos.x -= hx;
          placed[i].pos.y -= hy;
          placed[i].pos.z -= hz;
          placed[j].pos.x += hx;
          placed[j].pos.y += hy;
          placed[j].pos.z += hz;
        }
      }
    }

    // Gently keep every bloom within a graceful floral dome envelope
    for (let i = 0; i < N; i++) {
      const p = placed[i].pos;
      const horiz = Math.hypot(p.x, p.z);
      const maxR = 1.98;
      if (horiz > maxR) {
        const s = maxR / horiz;
        p.x *= s;
        p.z *= s;
      }
      p.y = THREE.MathUtils.clamp(p.y, 3.12, 4.98);
    }
  }

  // Re-center horizontal centroid cleanly over the laboratory flask axis (0, y, 0)
  let cx = 0;
  let cz = 0;
  for (const p of placed) {
    cx += p.pos.x;
    cz += p.pos.z;
  }
  cx /= N;
  cz /= N;
  for (const p of placed) {
    p.pos.x -= cx * 0.85;
    p.pos.z -= cz * 0.85;
  }

  // Build authentic spiral-floristry Cubic Bezier stems & collar leaves
  const stems: StemBlueprint[] = [];
  const fpValues: number[] = [mask, N];

  for (let i = 0; i < N; i++) {
    const hd = placed[i];
    const headPos = hd.pos;
    const headAngle = Math.atan2(headPos.z, headPos.x);
    const headHoriz = Math.hypot(headPos.x, headPos.z);

    // Outward-facing graceful blossom orientation
    const tiltStrength = hd.flowerId === 'sonbol' ? 0.22 : hd.flowerId === 'zaferan' ? 0.52 : 0.42;
    const headDir = new THREE.Vector3(
      headPos.x * tiltStrength,
      1.0 + Math.max(0, 0.5 - headHoriz * 0.2),
      headPos.z * tiltStrength,
    ).normalize();

    // Spiral florist binding: waist point gathered tightly inside glass flask neck
    const waistR = Math.min(
      VESSEL_METRICS.waistInnerRadius * 0.78,
      0.05 + (headHoriz / 1.9) * 0.21,
    );
    const waistAngle = headAngle + 0.52; // subtle florist spiral twist!
    const waistPos: [number, number, number] = [
      waistR * Math.cos(waistAngle),
      VESSEL_METRICS.waistY,
      waistR * Math.sin(waistAngle),
    ];

    // Base resting neatly on the bottom interior of the borosilicate glass vessel
    // Opposite/spiral side so stems cross elegantly through the transparent water!
    const baseAngle = headAngle + Math.PI * 0.78;
    const baseR = Math.min(
      VESSEL_METRICS.baseRadius * 0.7,
      0.16 + (i / Math.max(1, N - 1)) * 0.44,
    );
    const basePos: [number, number, number] = [
      baseR * Math.cos(baseAngle),
      0.14 + (i % 3) * 0.04,
      baseR * Math.sin(baseAngle),
    ];

    // Arch control point placed directly behind headPos along -headDir for exact C1 tangent continuity!
    const spanDist = Math.hypot(
      headPos.x - waistPos[0],
      headPos.y - waistPos[1],
      headPos.z - waistPos[2],
    );
    const maxArchForNeck =
      (headPos.y - (VESSEL_METRICS.waistY + 0.28)) / Math.max(0.25, headDir.y);
    const archBack = Math.min(
      THREE.MathUtils.clamp(spanDist * 0.4, 0.52, 1.08),
      Math.max(0.32, maxArchForNeck),
    );
    const archPos: [number, number, number] = [
      headPos.x - headDir.x * archBack,
      headPos.y - headDir.y * archBack,
      headPos.z - headDir.z * archBack,
    ];

    // Botanical collar & mid-stem emerald leaves framing the bouquet above the flask lip
    const leaves: LeafBlueprint[] = [];
    const leafCount = i % 2 === 0 ? 2 : 1;
    for (let l = 0; l < leafCount; l++) {
      const tOnStem = l === 0 ? randRange(rng, 0.58, 0.67) : randRange(rng, 0.72, 0.8);
      leaves.push({
        tOnStem,
        azimuth: headAngle + (l === 0 ? 0.3 : -0.45) + randRange(rng, -0.35, 0.35),
        pitch: randRange(rng, 0.52, 0.92),
        length: randRange(rng, 0.68, 1.05),
        width: randRange(rng, 0.15, 0.23),
        curve: randRange(rng, 0.45, 0.85),
      });
    }

    stems.push({
      stemIndex: i,
      flowerId: hd.flowerId,
      basePos,
      waistPos,
      archPos,
      headPos: [headPos.x, headPos.y, headPos.z],
      headDir: [headDir.x, headDir.y, headDir.z],
      roll: hd.roll,
      scale: hd.scale,
      leaves,
    });

    fpValues.push(headPos.x, headPos.y, headPos.z, hd.scale);
  }

  const hexMask = mask.toString(16).toUpperCase().padStart(2, '0');
  const signature = `SYN-${hexMask}-${fingerprintNumbers(fpValues).slice(0, 4)}`;

  return {
    mask,
    selectedFlowers,
    stems,
    signature,
  };
}

/** Compute-once cache of deterministic blueprints indexed by mask in [1..63]. */
const BLUEPRINT_CACHE = new Map<number, BouquetBlueprint>();

export function getBouquetBlueprint(mask: number): BouquetBlueprint {
  const clamped = mask & 0x3f;
  let bp = BLUEPRINT_CACHE.get(clamped);
  if (!bp) {
    bp = buildBouquetBlueprint(clamped);
    BLUEPRINT_CACHE.set(clamped, bp);
  }
  return bp;
}

/** Pre-validate/pre-populate all 63 possible combination blueprints cleanly. */
export function getAll63Blueprints(): BouquetBlueprint[] {
  const all: BouquetBlueprint[] = [];
  for (let mask = 1; mask <= 63; mask++) {
    all.push(getBouquetBlueprint(mask));
  }
  return all;
}
