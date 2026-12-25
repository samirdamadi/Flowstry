import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FLOWERS_BY_ID } from '../chemistry/flowers';
import type { SynthesisPlan } from '../types/chemistry';
import { createRng, hashInts, randRange, smoothstep } from '../utils/prng';

interface AromaticParticlesProps {
  plan: SynthesisPlan;
  progressRef: React.MutableRefObject<number>;
  isPlayingRef: React.MutableRefObject<boolean>;
}

/**
 * Deterministic volatile organic compound (VOC) fragrance micro-sparkles
 * gently rising from assembled blossoms in the bouquet.
 */
export const AromaticParticles = memo(function AromaticParticles({
  plan,
  progressRef,
  isPlayingRef,
}: AromaticParticlesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const driftTimeRef = useRef(0);

  const particles = useMemo(() => {
    const rng = createRng(hashInts(0x4a7b29, plan.mask));
    const list: Array<{
      origin: THREE.Vector3;
      color: THREE.Color;
      phase: number;
      speed: number;
      radius: number;
      rise: number;
      unlockProgress: number;
    }> = [];

    const countPerStem = Math.max(3, Math.floor(64 / Math.max(1, plan.blueprint.stems.length)));
    for (const stem of plan.blueprint.stems) {
      const f = FLOWERS_BY_ID[stem.flowerId];
      const baseColor = new THREE.Color(f.accentColor).lerp(
        new THREE.Color(f.secondaryColor),
        0.5,
      );
      const stepForFlower = plan.steps.find((s) => s.flowerId === stem.flowerId);
      const unlockProgress = stepForFlower ? stepForFlower.tEnd : 0.65;

      for (let k = 0; k < countPerStem; k++) {
        list.push({
          origin: new THREE.Vector3(
            stem.headPos[0] + randRange(rng, -0.35, 0.35),
            stem.headPos[1] + randRange(rng, 0.1, 0.55),
            stem.headPos[2] + randRange(rng, -0.35, 0.35),
          ),
          color: baseColor.clone().multiplyScalar(1.45),
          phase: randRange(rng, 0, 1),
          speed: randRange(rng, 0.06, 0.12),
          radius: randRange(rng, 0.08, 0.24),
          rise: randRange(rng, 0.8, 1.55),
          unlockProgress,
        });
      }
    }
    return list;
  }, [plan]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorAppliedRef = useRef<SynthesisPlan | null>(null);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (colorAppliedRef.current !== plan) {
      particles.forEach((p, idx) => {
        mesh.setColorAt(idx, p.color);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      colorAppliedRef.current = plan;
    }

    const prog = progressRef.current;
    // Keep volatile aroma micro-sparkles gently rising during playback AND after full completion;
    // freeze only when the user explicitly pauses mid-synthesis!
    if (isPlayingRef.current || prog >= 0.996) {
      driftTimeRef.current += Math.min(delta, 0.05);
    }

    const tNow = driftTimeRef.current;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const vis = smoothstep(p.unlockProgress - 0.04, p.unlockProgress + 0.05, prog);
      if (vis <= 0.001) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const cycle = (p.phase + tNow * p.speed) % 1;
      const env = Math.sin(cycle * Math.PI);
      const ang = cycle * Math.PI * 3.5 + i;
      dummy.position.set(
        p.origin.x + Math.cos(ang) * p.radius * cycle,
        p.origin.y + cycle * p.rise,
        p.origin.z + Math.sin(ang) * p.radius * cycle,
      );
      dummy.scale.setScalar(0.017 * env * vis);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      key={`aroma-${plan.mask}-${particles.length}`}
      ref={meshRef}
      args={[undefined, undefined, particles.length]}
      frustumCulled={false}
    >
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial
        toneMapped={false}
        transparent
        opacity={0.78}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </instancedMesh>
  );
});
