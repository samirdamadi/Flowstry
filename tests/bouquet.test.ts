import { describe, expect, it } from 'vitest';
import {
  buildBouquetBlueprint,
  getAll63Blueprints,
  VESSEL_METRICS,
} from '../src/bouquet/blueprints';
import {
  buildSynthesisPlan,
  clearSynthesisPlanCache,
  getActiveStepAtProgress,
  getOrBuildSynthesisPlan,
} from '../src/bouquet/synthesisEngine';
import { FLOWERS_BY_ID, maskToFlowerIds } from '../src/chemistry/flowers';

describe('Deterministic 63-Combination Bouquet & Synthesis Engine', () => {
  it('generates valid, grounded, non-overlapping blueprints for all 63 non-empty flower combinations', () => {
    const all = getAll63Blueprints();
    expect(all.length).toBe(63);

    for (let mask = 1; mask <= 63; mask++) {
      const bp = all[mask - 1];
      expect(bp.mask).toBe(mask);
      const expectedFlowers = maskToFlowerIds(mask);
      expect(bp.selectedFlowers).toEqual(expectedFlowers);
      expect(bp.stems.length).toBeGreaterThanOrEqual(7);
      expect(bp.stems.length).toBeLessThanOrEqual(18);

      // Every selected flower must appear in the bouquet stems
      const present = new Set(bp.stems.map((s) => s.flowerId));
      for (const fId of expectedFlowers) {
        expect(present.has(fId), `Flower ${fId} missing in mask ${mask}`).toBe(true);
      }

      // Every stem must be properly grounded inside vessel base & waist
      for (const stem of bp.stems) {
        const baseR = Math.hypot(stem.basePos[0], stem.basePos[2]);
        expect(baseR).toBeLessThan(VESSEL_METRICS.baseRadius);
        expect(stem.basePos[1]).toBeGreaterThan(0.05);
        expect(stem.basePos[1]).toBeLessThan(0.5);

        const waistR = Math.hypot(stem.waistPos[0], stem.waistPos[2]);
        expect(waistR).toBeLessThan(VESSEL_METRICS.waistInnerRadius);
        expect(Math.abs(stem.waistPos[1] - VESSEL_METRICS.waistY)).toBeLessThan(0.05);

        expect(stem.headPos[1]).toBeGreaterThan(VESSEL_METRICS.rimY + 0.4);
        for (const v of [...stem.basePos, ...stem.waistPos, ...stem.archPos, ...stem.headPos]) {
          expect(Number.isFinite(v)).toBe(true);
        }

        // Exact C1 tangent continuity where stem meets flower head (zero angular kinks on spires/stems)
        const tx = stem.headPos[0] - stem.archPos[0];
        const ty = stem.headPos[1] - stem.archPos[1];
        const tz = stem.headPos[2] - stem.archPos[2];
        const tLen = Math.hypot(tx, ty, tz);
        expect(tLen).toBeGreaterThan(0.2);
        const alignment =
          (tx * stem.headDir[0] + ty * stem.headDir[1] + tz * stem.headDir[2]) / tLen;
        expect(
          alignment,
          `Stem tangent kink detected in mask ${mask} stem ${stem.stemIndex} (${stem.flowerId})`,
        ).toBeGreaterThan(0.999);
      }

      // Check minimum flower head clearance (no extreme clipping/stacking)
      for (let i = 0; i < bp.stems.length; i++) {
        for (let j = i + 1; j < bp.stems.length; j++) {
          const a = bp.stems[i];
          const b = bp.stems[j];
          const ay = a.headPos[1] + (a.flowerId === 'sonbol' ? 0.45 : 0.2);
          const by = b.headPos[1] + (b.flowerId === 'sonbol' ? 0.45 : 0.2);
          const d = Math.hypot(
            a.headPos[0] - b.headPos[0],
            ay - by,
            a.headPos[2] - b.headPos[2],
          );
          const minAllowed =
            (FLOWERS_BY_ID[a.flowerId].headRadius * a.scale +
              FLOWERS_BY_ID[b.flowerId].headRadius * b.scale) *
            0.72;
          expect(
            d,
            `Overlap detected in mask ${mask} between stem ${i} (${a.flowerId}) and ${j} (${b.flowerId}): dist=${d.toFixed(3)}`,
          ).toBeGreaterThan(minAllowed);
        }
      }
    }
  });

  it('is 100% deterministic across repeated builds with zero randomness', () => {
    for (const mask of [1, 7, 21, 42, 63]) {
      const bp1 = buildBouquetBlueprint(mask);
      const bp2 = buildBouquetBlueprint(mask);
      expect(bp1).toEqual(bp2);

      const plan1 = buildSynthesisPlan(mask);
      const plan2 = buildSynthesisPlan(mask);
      expect(plan1.fingerprint).toBe(plan2.fingerprint);
      expect(plan1.steps).toEqual(plan2.steps);
      expect(plan1.units.length).toBe(plan2.units.length);
      expect(plan1.units[0]).toEqual(plan2.units[0]);
      expect(plan1.units[plan1.units.length - 1]).toEqual(
        plan2.units[plan2.units.length - 1],
      );
    }
  });

  it('computes each combination once and replays directly from cache', () => {
    clearSynthesisPlanCache();
    const first = getOrBuildSynthesisPlan(63);
    expect(first.fromCache).toBe(false);

    const second = getOrBuildSynthesisPlan(63);
    expect(second.fromCache).toBe(true);
    expect(second.plan).toBe(first.plan);
  });

  it('builds gap-free, ordered molecular synthesis timelines for ALL 63 combinations including every signature molecule', () => {
    const fingerprints = new Set<string>();
    for (let mask = 1; mask <= 63; mask++) {
      const plan = buildSynthesisPlan(mask);
      expect(plan.steps.length).toBeGreaterThanOrEqual(6);
      expect(plan.units.length).toBeGreaterThan(80);
      expect(plan.totalMicroAtoms).toBeGreaterThan(500);
      expect(plan.totalMicroBonds).toBeGreaterThan(500);
      fingerprints.add(plan.fingerprint);

      // Continuous gap-free timeline covering [0, 1]
      expect(plan.steps[0].tStart).toBe(0);
      expect(plan.steps[plan.steps.length - 1].tEnd).toBeCloseTo(1.0, 6);
      for (let i = 0; i < plan.steps.length; i++) {
        const st = plan.steps[i];
        expect(st.tEnd).toBeGreaterThan(st.tStart);
        if (i > 0) {
          expect(st.tStart).toBeCloseTo(plan.steps[i - 1].tEnd, 6);
        }
      }

      // Every selected flower's 4 molecules are represented in the synthesis timeline
      const stepMolSet = new Set(plan.steps.map((s) => s.moleculeId));
      for (const fId of maskToFlowerIds(mask)) {
        for (const mId of FLOWERS_BY_ID[fId].moleculeIds) {
          expect(
            stepMolSet.has(mId),
            `Molecule ${mId} for flower ${fId} missing in synthesis plan for mask ${mask}`,
          ).toBe(true);
        }
      }

      // Every unit has valid launch < dock inside its step window
      for (const u of plan.units) {
        const st = plan.steps[u.stepIndex];
        expect(u.tLaunch).toBeGreaterThanOrEqual(st.tStart - 1e-6);
        expect(u.tDock).toBeGreaterThan(u.tLaunch);
        expect(u.tDock).toBeLessThanOrEqual(st.tEnd + 1e-6);
      }

      // Active step lookup works cleanly at boundaries
      expect(getActiveStepAtProgress(plan, 0)?.index).toBe(0);
      expect(getActiveStepAtProgress(plan, 0.5)).not.toBeNull();
      expect(getActiveStepAtProgress(plan, 1.0)?.index).toBe(plan.steps.length - 1);
    }
    expect(fingerprints.size).toBe(63);
  });

  it('rejects invalid zero mask cleanly', () => {
    expect(() => buildBouquetBlueprint(0)).toThrow();
  });
});
