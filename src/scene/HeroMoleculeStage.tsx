import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { HERO_EMITTER_POS } from '../bouquet/synthesisEngine';
import { ELEMENTS } from '../chemistry/elements';
import { FLOWERS_BY_ID } from '../chemistry/flowers';
import { MOLECULES_BY_ID } from '../chemistry/molecules';
import type { ColorMode, ElementSymbol, SynthesisStep } from '../types/chemistry';
import { smoothstep } from '../utils/prng';

/** Shared unit geometries reused across every Hero Molecule step (zero per-step geometry allocation churn!). */
const HERO_ATOM_SPHERE_GEO = new THREE.SphereGeometry(1, 18, 14);
const HERO_BOND_CYLINDER_GEO = new THREE.CylinderGeometry(1, 1, 1, 10);

interface HeroMoleculeStageProps {
  activeStep: SynthesisStep | null;
  progressRef: React.MutableRefObject<number>;
  isPlayingRef: React.MutableRefObject<boolean>;
  colorMode: ColorMode;
  showLabel: boolean;
  isComplete: boolean;
}

/**
 * Full All-Atom 3D Hero Molecule Showcase hovering inside a precision laboratory orbital chamber.
 * Displays every molecule with its name & chemical formula live while emitting molecular streams into the bouquet.
 */
export const HeroMoleculeStage = memo(function HeroMoleculeStage({
  activeStep,
  progressRef,
  isPlayingRef,
  colorMode,
  showLabel,
  isComplete,
}: HeroMoleculeStageProps) {
  const rootRef = useRef<THREE.Group>(null);
  const molGroupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const spinTimeRef = useRef(0);
  const { size } = useThree();

  const isNarrow = size.width < 768;
  const chamberScaleFactor = isNarrow ? 0.8 : 1.0;

  const molecule = activeStep ? MOLECULES_BY_ID[activeStep.moleculeId] : null;
  const accentColor = molecule ? molecule.botanicalColor : '#38bdf8';

  // Memoize reusable per-element & bond materials (at most 6 materials total instead of ~200 per molecule!)
  const materials = useMemo(() => {
    const atomMats = {} as Record<ElementSymbol, THREE.MeshPhysicalMaterial>;
    const accent = new THREE.Color(accentColor);
    (Object.keys(ELEMENTS) as ElementSymbol[]).forEach((el) => {
      const cpk = ELEMENTS[el].cpkColor;
      const color =
        colorMode === 'cpk' || el !== 'C'
          ? new THREE.Color(cpk)
          : new THREE.Color(cpk).lerp(accent, 0.55);
      atomMats[el] = new THREE.MeshPhysicalMaterial({
        color,
        emissive: el === 'C' ? accent : new THREE.Color(cpk),
        emissiveIntensity: 0.28,
        roughness: 0.18,
        metalness: 0.18,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      });
    });

    const bondMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: accent,
      emissiveIntensity: 0.16,
      roughness: 0.28,
      metalness: 0.45,
    });

    return { atomMats, bondMat };
  }, [accentColor, colorMode]);

  useEffect(() => {
    return () => {
      Object.values(materials.atomMats).forEach((m) => m.dispose());
      materials.bondMat.dispose();
    };
  }, [materials]);

  // Build exact all-atom 3D ball-and-stick representation (including every Hydrogen & double bond!)
  const { atomMeshes, bondMeshes } = useMemo(() => {
    if (!molecule) {
      return { atomMeshes: [], bondMeshes: [] };
    }
    const targetR = 0.62;
    const scale = targetR / Math.max(1.8, molecule.radius);
    const yAxis = new THREE.Vector3(0, 1, 0);

    const atoms = molecule.atoms.map((a, idx) => {
      const info = ELEMENTS[a.element];
      return {
        key: `a-${idx}`,
        pos: [a.pos[0] * scale, a.pos[1] * scale, a.pos[2] * scale] as [number, number, number],
        radius: info.displayRadius * scale * 0.92,
        cpkColor: info.cpkColor,
        element: a.element,
      };
    });

    const bonds: Array<{
      key: string;
      pos: [number, number, number];
      quat: [number, number, number, number];
      length: number;
      radius: number;
    }> = [];

    // Precompute adjacency list so every double bond lies cleanly in its true local sp² plane
    const adj: number[][] = Array.from({ length: molecule.atoms.length }, () => []);
    for (const b of molecule.bonds) {
      adj[b.from].push(b.to);
      adj[b.to].push(b.from);
    }

    molecule.bonds.forEach((b, idx) => {
      const pa = new THREE.Vector3(...molecule.atoms[b.from].pos).multiplyScalar(scale);
      const pb = new THREE.Vector3(...molecule.atoms[b.to].pos).multiplyScalar(scale);
      const diff = pb.clone().sub(pa);
      const len = diff.length();
      const dir = diff.clone().divideScalar(Math.max(1e-5, len));
      const q = new THREE.Quaternion().setFromUnitVectors(yAxis, dir);
      const mid = pa.clone().add(pb).multiplyScalar(0.5);

      if (b.order >= 2) {
        let inPlanePerp: THREE.Vector3 | null = null;
        const candidates: Array<{ originIdx: number; nbIdx: number }> = [];
        for (const nb of adj[b.from]) {
          if (nb !== b.to) candidates.push({ originIdx: b.from, nbIdx: nb });
        }
        for (const nb of adj[b.to]) {
          if (nb !== b.from) candidates.push({ originIdx: b.to, nbIdx: nb });
        }
        // Prefer heavy-atom neighbor to define the local sp² plane
        candidates.sort(
          (u, v) =>
            (molecule.atoms[u.nbIdx].element === 'H' ? 1 : 0) -
            (molecule.atoms[v.nbIdx].element === 'H' ? 1 : 0),
        );
        for (const cand of candidates) {
          const pOrig = new THREE.Vector3(...molecule.atoms[cand.originIdx].pos);
          const pNb = new THREE.Vector3(...molecule.atoms[cand.nbIdx].pos);
          const vNb = pNb.sub(pOrig);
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
        const off = inPlanePerp.multiplyScalar(0.095 * scale);
        const m1 = mid.clone().add(off);
        const m2 = mid.clone().sub(off);
        bonds.push({
          key: `b-${idx}-a`,
          pos: [m1.x, m1.y, m1.z],
          quat: [q.x, q.y, q.z, q.w],
          length: len,
          radius: 0.068 * scale,
        });
        bonds.push({
          key: `b-${idx}-b`,
          pos: [m2.x, m2.y, m2.z],
          quat: [q.x, q.y, q.z, q.w],
          length: len,
          radius: 0.068 * scale,
        });
      } else {
        bonds.push({
          key: `b-${idx}`,
          pos: [mid.x, mid.y, mid.z],
          quat: [q.x, q.y, q.z, q.w],
          length: len,
          radius: 0.092 * scale,
        });
      }
    });

    return { atomMeshes: atoms, bondMeshes: bonds };
  }, [molecule]);

  // Luminous curved synthesis bridge connecting Hero Emitter -> Active Flower Target Center
  const beamGeometry = useMemo(() => {
    if (!activeStep) return null;
    const start = new THREE.Vector3(...HERO_EMITTER_POS);
    const end = new THREE.Vector3(...activeStep.targetCenter);
    const mid = start.clone().lerp(end, 0.5);
    mid.y = Math.max(start.y, end.y) + 0.72;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    return new THREE.TubeGeometry(curve, 36, 0.011, 6, false);
  }, [activeStep]);

  useEffect(() => {
    return () => {
      beamGeometry?.dispose();
    };
  }, [beamGeometry]);

  useFrame((_, delta) => {
    if (isPlayingRef.current) {
      spinTimeRef.current += Math.min(delta, 0.05);
    }
    const t = spinTimeRef.current;
    const prog = progressRef.current;

    // Fade Hero Stage out gracefully upon full bouquet completion
    const completionFade = 1 - smoothstep(0.985, 0.999, prog);
    let stepIntro = 1;
    if (activeStep) {
      const span = Math.max(1e-4, activeStep.tEnd - activeStep.tStart);
      stepIntro = smoothstep(activeStep.tStart, activeStep.tStart + span * 0.12, prog);
    }
    const visibleScale = activeStep
      ? Math.max(0.0001, completionFade * (0.35 + 0.65 * stepIntro) * chamberScaleFactor)
      : 0.0001;

    if (rootRef.current) {
      rootRef.current.visible = completionFade > 0.02 && Boolean(activeStep);
      rootRef.current.scale.setScalar(visibleScale);
    }
    if (molGroupRef.current) {
      molGroupRef.current.rotation.y = t * 0.95;
      molGroupRef.current.rotation.x = Math.sin(t * 0.55) * 0.28;
      molGroupRef.current.position.y = Math.sin(t * 1.8) * 0.045;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z = t * 0.45;
      ringARef.current.rotation.x = Math.PI * 0.36 + Math.sin(t * 0.35) * 0.14;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 0.32;
      ringBRef.current.rotation.y = t * 0.42;
    }
  });

  if (!activeStep || !molecule) return null;

  const targetFlowerFa =
    activeStep.flowerId === 'foundation'
      ? 'بافت ساقه و کلروفیل'
      : FLOWERS_BY_ID[activeStep.flowerId].nameFa;

  return (
    <group name="hero-molecule-stage">
      {/* Subtle luminous energy conduit from emitter to active target flower */}
      {beamGeometry && !isComplete && (
        <mesh geometry={beamGeometry}>
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Floating Hero Synthesis Chamber */}
      <group ref={rootRef} position={HERO_EMITTER_POS}>
        {/* Outer precision laboratory gimbal rings */}
        <mesh ref={ringARef}>
          <torusGeometry args={[0.88, 0.011, 10, 64]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={0.75}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={ringBRef}>
          <torusGeometry args={[0.76, 0.008, 8, 64]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.55}
            toneMapped={false}
          />
        </mesh>

        {/* Soft volumetric halo sphere */}
        <mesh>
          <sphereGeometry args={[0.74, 24, 24]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={0.07}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Full All-Atom 3D Molecule rotating inside chamber (shared geometries & materials!) */}
        <group ref={molGroupRef}>
          {atomMeshes.map((a) => (
            <mesh
              key={a.key}
              position={a.pos}
              scale={[a.radius, a.radius, a.radius]}
              geometry={HERO_ATOM_SPHERE_GEO}
              material={materials.atomMats[a.element]}
            />
          ))}
          {bondMeshes.map((b) => (
            <mesh
              key={b.key}
              position={b.pos}
              quaternion={b.quat}
              scale={[b.radius, b.length, b.radius]}
              geometry={HERO_BOND_CYLINDER_GEO}
              material={materials.bondMat}
            />
          ))}
        </group>

        {/* Crisp Floating 3D Academic Callout Name Tag cleanly beneath orbital chamber (desktop/tablet; mobile uses dedicated top HUD banner) */}
        {showLabel && !isComplete && !isNarrow && (
          <Html
            position={[0, -1.06, 0]}
            center
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            <div
              dir="rtl"
              className="whitespace-nowrap rounded-xl border border-sky-400/40 bg-[#060c1c]/90 px-3 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.72)] backdrop-blur-md"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 shrink-0 rounded-full shadow-[0_0_8px_currentColor]"
                  style={{ backgroundColor: accentColor, color: accentColor }}
                />
                <span className="font-sans text-xs font-bold tracking-tight text-slate-50">
                  {molecule.nameFa}
                </span>
              </div>
              <div
                dir="ltr"
                className="mt-0.5 flex items-center justify-between gap-2.5 font-mono text-[10px] text-sky-300"
              >
                <span>{molecule.nameEn}</span>
                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-200">
                  {molecule.formula}
                </span>
              </div>
              <div className="mt-1 border-t border-slate-700/60 pt-0.5 font-sans text-[9.5px] text-slate-300">
                مقصد: <span className="text-slate-100">{targetFlowerFa}</span>
              </div>
            </div>
          </Html>
        )}
      </group>
    </group>
  );
});
