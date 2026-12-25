import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ELEMENTS } from '../chemistry/elements';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { ColorMode, FlowerId, SynthesisPlan } from '../types/chemistry';
import { easeInOutQuint } from '../utils/prng';

interface MolecularCloudProps {
  plan: SynthesisPlan;
  progressRef: React.MutableRefObject<number>;
  isPlayingRef: React.MutableRefObject<boolean>;
  colorMode: ColorMode;
  highlightMoleculeId: string | null;
  highlightFlowerId: FlowerId | null;
}

interface PrecomputedUnitData {
  unitIndex: number;
  moleculeId: string;
  flowerId: FlowerId | 'foundation';
  atomStart: number;
  atomCount: number;
  bondStart: number;
  bondCylinderCount: number;
  emitPos: THREE.Vector3;
  ctrlPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  scale: number;
  tLaunch: number;
  tDock: number;
  botanicalColor: THREE.Color;
  emissiveColor: THREE.Color;
  emissiveBoost: number;
}

/**
 * High-performance GPU InstancedMesh 3D Molecular Assembly Renderer.
 * Animates thousands of real 3D miniature molecules (atoms + single & parallel double bonds)
 * deterministically from the Hero Synthesis Stage straight onto every petal, stigma, corona, leaf, and stem.
 */
export const MolecularCloud = memo(function MolecularCloud({
  plan,
  progressRef,
  isPlayingRef,
  colorMode,
  highlightMoleculeId,
  highlightFlowerId,
}: MolecularCloudProps) {
  const atomsMeshRef = useRef<THREE.InstancedMesh>(null);
  const bondsMeshRef = useRef<THREE.InstancedMesh>(null);
  const swayTimeRef = useRef(0);
  const breezeAmpRef = useRef(0);

  // Pack all atom & bond templates cleanly for zero-allocation 60 FPS useFrame updates
  const packed = useMemo(() => {
    let totalAtoms = 0;
    let totalBondCyls = 0;

    const unitList: PrecomputedUnitData[] = [];

    for (const u of plan.units) {
      const mol = MOLECULES_BY_ID[u.moleculeId];
      const atomStart = totalAtoms;
      const atomCount = mol.microAtoms.length;
      totalAtoms += atomCount;

      const bondStart = totalBondCyls;
      let bondCyls = 0;
      for (const b of mol.microBonds) {
        bondCyls += b.order >= 2 ? 2 : 1;
      }
      totalBondCyls += bondCyls;

      unitList.push({
        unitIndex: u.unitIndex,
        moleculeId: u.moleculeId,
        flowerId: u.flowerId,
        atomStart,
        atomCount,
        bondStart,
        bondCylinderCount: bondCyls,
        emitPos: new THREE.Vector3(...u.emitPos),
        ctrlPos: new THREE.Vector3(...u.ctrlPos),
        targetPos: new THREE.Vector3(...u.targetPos),
        targetQuat: new THREE.Quaternion(...u.targetQuat),
        spinAxis: new THREE.Vector3(...u.spinAxis),
        scale: u.scale,
        tLaunch: u.tLaunch,
        tDock: u.tDock,
        botanicalColor: new THREE.Color(u.botanicalColor),
        emissiveColor: new THREE.Color(mol.emissiveTint),
        emissiveBoost: u.emissiveBoost,
      });
    }

    // Precompute local atom offsets, radii, CPK colors, and bond segments per molecule ID
    const molTemplates = new Map<
      string,
      {
        atomOffsets: THREE.Vector3[];
        atomRadii: number[];
        atomCpkColors: THREE.Color[];
        atomIsHetero: boolean[];
        bondSegments: Array<{
          mid: THREE.Vector3;
          quat: THREE.Quaternion;
          length: number;
          radius: number;
        }>;
      }
    >();

    const yAxis = new THREE.Vector3(0, 1, 0);
    for (const mId of plan.uniqueMoleculeIds) {
      const mol = MOLECULES_BY_ID[mId];
      const atomOffsets = mol.microAtoms.map((a) => new THREE.Vector3(...a.pos));
      const atomRadii = mol.microAtoms.map((a) => ELEMENTS[a.element].displayRadius * 1.16);
      const atomCpkColors = mol.microAtoms.map(
        (a) => new THREE.Color(ELEMENTS[a.element].cpkColor),
      );
      const atomIsHetero = mol.microAtoms.map((a) => a.element !== 'C');

      const bondSegments: Array<{
        mid: THREE.Vector3;
        quat: THREE.Quaternion;
        length: number;
        radius: number;
      }> = [];

      const microAdj: number[][] = Array.from({ length: mol.microAtoms.length }, () => []);
      for (const b of mol.microBonds) {
        microAdj[b.from].push(b.to);
        microAdj[b.to].push(b.from);
      }

      for (const b of mol.microBonds) {
        const pa = atomOffsets[b.from];
        const pb = atomOffsets[b.to];
        const diff = pb.clone().sub(pa);
        const len = diff.length();
        const dir = diff.clone().divideScalar(Math.max(1e-5, len));
        const q = new THREE.Quaternion().setFromUnitVectors(yAxis, dir);
        const mid = pa.clone().add(pb).multiplyScalar(0.5);

        if (b.order >= 2) {
          // Authentic parallel twin cylinders aligned in the exact local sp² molecular plane!
          let inPlanePerp: THREE.Vector3 | null = null;
          const tryNeighbors = [
            ...microAdj[b.from].filter((nb) => nb !== b.to).map((nb) => [b.from, nb] as const),
            ...microAdj[b.to].filter((nb) => nb !== b.from).map((nb) => [b.to, nb] as const),
          ];
          for (const [origIdx, nbIdx] of tryNeighbors) {
            const vNb = atomOffsets[nbIdx].clone().sub(atomOffsets[origIdx]);
            const planeNormal = new THREE.Vector3().crossVectors(dir, vNb);
            if (planeNormal.lengthSq() > 1e-6) {
              planeNormal.normalize();
              inPlanePerp = new THREE.Vector3().crossVectors(planeNormal, dir).normalize();
              break;
            }
          }
          if (!inPlanePerp) {
            const ref = Math.abs(dir.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
            inPlanePerp = new THREE.Vector3().crossVectors(dir, ref).normalize();
          }
          const off = inPlanePerp.multiplyScalar(0.11);
          bondSegments.push({
            mid: mid.clone().add(off),
            quat: q.clone(),
            length: len,
            radius: 0.105,
          });
          bondSegments.push({
            mid: mid.clone().sub(off),
            quat: q.clone(),
            length: len,
            radius: 0.105,
          });
        } else {
          bondSegments.push({
            mid,
            quat: q,
            length: len,
            radius: 0.145,
          });
        }
      }

      molTemplates.set(mId, {
        atomOffsets,
        atomRadii,
        atomCpkColors,
        atomIsHetero,
        bondSegments,
      });
    }

    return {
      totalAtoms: Math.max(1, totalAtoms),
      totalBondCyls: Math.max(1, totalBondCyls),
      unitList,
      molTemplates,
    };
  }, [plan]);

  // Shared pre-allocated scratch objects (ZERO garbage collection inside useFrame!)
  const scratch = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      atomPos: new THREE.Vector3(),
      bondPos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      spinQuat: new THREE.Quaternion(),
      bondQuat: new THREE.Quaternion(),
      scaleVec: new THREE.Vector3(),
      mat: new THREE.Matrix4(),
      zeroMat: new THREE.Matrix4().makeScale(0, 0, 0),
      col: new THREE.Color(),
      bondCol: new THREE.Color(),
      cpkBondColor: new THREE.Color('#cbd5e1'),
      perpA: new THREE.Vector3(),
      perpB: new THREE.Vector3(),
      flightDir: new THREE.Vector3(),
    }),
    [],
  );

  // Initialize hidden matrices cleanly on plan change
  useEffect(() => {
    const aMesh = atomsMeshRef.current;
    const bMesh = bondsMeshRef.current;
    if (aMesh) {
      for (let i = 0; i < packed.totalAtoms; i++) {
        aMesh.setMatrixAt(i, scratch.zeroMat);
        aMesh.setColorAt(i, scratch.cpkBondColor);
      }
      aMesh.instanceMatrix.needsUpdate = true;
      if (aMesh.instanceColor) aMesh.instanceColor.needsUpdate = true;
    }
    if (bMesh) {
      for (let i = 0; i < packed.totalBondCyls; i++) {
        bMesh.setMatrixAt(i, scratch.zeroMat);
        bMesh.setColorAt(i, scratch.cpkBondColor);
      }
      bMesh.instanceMatrix.needsUpdate = true;
      if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    }
  }, [packed, scratch]);

  useFrame((_, delta) => {
    const aMesh = atomsMeshRef.current;
    const bMesh = bondsMeshRef.current;
    if (!aMesh || !bMesh) return;

    const dt = Math.min(delta, 0.05);
    if (isPlayingRef.current) {
      swayTimeRef.current += dt;
      breezeAmpRef.current = Math.min(1, breezeAmpRef.current + dt * 2.5);
    } else {
      // Smoothly settle docked molecules right onto exact deterministic petal coordinates when paused/complete
      breezeAmpRef.current = Math.max(0, breezeAmpRef.current - dt * 4.0);
    }

    const prog = progressRef.current;
    const swayT = swayTimeRef.current;
    const breezeFactor = breezeAmpRef.current;
    const isCpk = colorMode === 'cpk';
    const hasFilter = Boolean(highlightMoleculeId || highlightFlowerId);

    const {
      pos,
      atomPos,
      bondPos,
      quat,
      spinQuat,
      bondQuat,
      scaleVec,
      mat,
      zeroMat,
      col,
      bondCol,
      cpkBondColor,
      perpA,
      perpB,
      flightDir,
    } = scratch;

    for (let ui = 0; ui < packed.unitList.length; ui++) {
      const u = packed.unitList[ui];
      const tpl = packed.molTemplates.get(u.moleculeId);
      if (!tpl) continue;

      if (prog < u.tLaunch) {
        // Not yet synthesized
        for (let ai = 0; ai < u.atomCount; ai++) {
          aMesh.setMatrixAt(u.atomStart + ai, zeroMat);
        }
        for (let bi = 0; bi < u.bondCylinderCount; bi++) {
          bMesh.setMatrixAt(u.bondStart + bi, zeroMat);
        }
        continue;
      }

      let unitScale = u.scale;
      let lumMult = 1.0;

      if (prog >= u.tDock) {
        // Docked in final deterministic 3D bouquet coordinates!
        pos.copy(u.targetPos);
        quat.copy(u.targetQuat);

        // Subtle organic living breeze only while playing (decays cleanly to exact deterministic coords on pause/complete)
        if (breezeFactor > 0.001) {
          const lift = Math.max(0, pos.y - 2.3);
          const breeze = 0.009 * lift * breezeFactor;
          pos.x += Math.sin(swayT * 1.15 + pos.z * 0.9) * breeze;
          pos.z += Math.cos(swayT * 0.95 + pos.x * 0.9) * breeze;
        }

        // Crisp crystalline flash immediately on docking (triggers selective HDR Bloom!)
        const sinceDock = prog - u.tDock;
        if (sinceDock < 0.028) {
          const pulse = 1.0 - sinceDock / 0.028;
          lumMult = 1.0 + pulse * pulse * 1.25;
          unitScale *= 1.0 + pulse * 0.18;
        }
      } else {
        // Active helical Bezier transit from Hero Synthesis Chamber -> Exact Petal Dock!
        const rawT = (prog - u.tLaunch) / Math.max(1e-5, u.tDock - u.tLaunch);
        const e = easeInOutQuint(rawT);
        const omt = 1 - e;

        // Quadratic Bezier: (1-e)^2*emit + 2(1-e)e*ctrl + e^2*target
        pos.set(
          omt * omt * u.emitPos.x + 2 * omt * e * u.ctrlPos.x + e * e * u.targetPos.x,
          omt * omt * u.emitPos.y + 2 * omt * e * u.ctrlPos.y + e * e * u.targetPos.y,
          omt * omt * u.emitPos.z + 2 * omt * e * u.ctrlPos.z + e * e * u.targetPos.z,
        );

        // Damped helical orbital swirl around trajectory axis
        flightDir.subVectors(u.targetPos, u.emitPos).normalize();
        perpA.set(-flightDir.z, 0, flightDir.x);
        if (perpA.lengthSq() < 1e-4) perpA.set(1, 0, 0);
        perpA.normalize();
        perpB.crossVectors(flightDir, perpA).normalize();

        const swirlAmp = Math.sin(rawT * Math.PI) * 0.24;
        const swirlAngle = rawT * Math.PI * 3.5 + u.unitIndex * 0.85;
        pos.addScaledVector(perpA, Math.cos(swirlAngle) * swirlAmp);
        pos.addScaledVector(perpB, Math.sin(swirlAngle) * swirlAmp);

        // Smooth tumble settling precisely into target petal tangent quaternion
        const remainingSpin = (1 - e) * Math.PI * 3.0;
        spinQuat.setFromAxisAngle(u.spinAxis, remainingSpin);
        quat.copy(u.targetQuat).multiply(spinQuat);

        // Dynamic scale swell & HDR luminescence during transit
        unitScale *= 0.45 + 0.55 * Math.sin(rawT * Math.PI * 0.72 + 0.25) * 1.2;
        lumMult = 1.55 + Math.sin(rawT * Math.PI) * 0.65;
      }

      // Highlight / isolation filter when inspecting a molecule or flower in the academic ledger
      if (hasFilter) {
        const match = highlightMoleculeId
          ? u.moleculeId === highlightMoleculeId
          : u.flowerId === highlightFlowerId;
        if (match) {
          lumMult *= 1.48;
          unitScale *= 1.18;
        } else {
          lumMult *= 0.22;
        }
      }

      // Update every atom sphere of this 3D micro-molecule
      for (let ai = 0; ai < u.atomCount; ai++) {
        atomPos.copy(tpl.atomOffsets[ai]).multiplyScalar(unitScale).applyQuaternion(quat).add(pos);
        const r = tpl.atomRadii[ai] * unitScale;
        scaleVec.set(r, r, r);
        mat.compose(atomPos, quat, scaleVec);
        aMesh.setMatrixAt(u.atomStart + ai, mat);

        if (isCpk) {
          col.copy(tpl.atomCpkColors[ai]).multiplyScalar(lumMult * 1.05);
        } else {
          // Lush botanical chromatic palette + subtle heteroatom chemical jewel glint!
          col.copy(u.botanicalColor);
          if (tpl.atomIsHetero[ai]) {
            col.lerp(tpl.atomCpkColors[ai], 0.28);
          }
          if (lumMult > 1.2) {
            col.lerp(u.emissiveColor, 0.35);
          }
          col.multiplyScalar(lumMult * u.emissiveBoost * 0.88);
        }
        aMesh.setColorAt(u.atomStart + ai, col);
      }

      // Update every covalent bond cylinder (including parallel twin double bonds!)
      bondCol.copy(isCpk ? cpkBondColor : u.botanicalColor).lerp(cpkBondColor, 0.45);
      bondCol.multiplyScalar(lumMult * 0.82);

      for (let bi = 0; bi < u.bondCylinderCount; bi++) {
        const seg = tpl.bondSegments[bi];
        bondPos.copy(seg.mid).multiplyScalar(unitScale).applyQuaternion(quat).add(pos);
        bondQuat.copy(quat).multiply(seg.quat);
        scaleVec.set(
          seg.radius * unitScale,
          seg.length * unitScale,
          seg.radius * unitScale,
        );
        mat.compose(bondPos, bondQuat, scaleVec);
        bMesh.setMatrixAt(u.bondStart + bi, mat);
        bMesh.setColorAt(u.bondStart + bi, bondCol);
      }
    }

    aMesh.instanceMatrix.needsUpdate = true;
    if (aMesh.instanceColor) aMesh.instanceColor.needsUpdate = true;
    bMesh.instanceMatrix.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
  });

  return (
    <group name="molecular-assembly-cloud">
      <instancedMesh
        key={`atoms-${plan.mask}-${packed.totalAtoms}`}
        ref={atomsMeshRef}
        args={[undefined, undefined, packed.totalAtoms]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 12, 9]} />
        <meshStandardMaterial
          roughness={0.22}
          metalness={0.2}
          toneMapped={false}
        />
      </instancedMesh>

      <instancedMesh
        key={`bonds-${plan.mask}-${packed.totalBondCyls}`}
        ref={bondsMeshRef}
        args={[undefined, undefined, packed.totalBondCyls]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 7, 1, true]} />
        <meshStandardMaterial
          roughness={0.28}
          metalness={0.35}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
});
