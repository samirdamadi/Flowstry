import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  buildFlowerHead,
  buildStemAndLeavesGeometry,
  frameFromDirection,
} from '../bouquet/petalGeometry';
import type {
  AnatomicalZone,
  FlowerId,
  RenderMode,
  SynthesisPlan,
} from '../types/chemistry';
import { smoothstep } from '../utils/prng';

interface BotanicalVeilsProps {
  plan: SynthesisPlan;
  progressRef: React.MutableRefObject<number>;
  renderMode: RenderMode;
  highlightFlowerId: FlowerId | null;
  highlightMoleculeId: string | null;
}

const VEIL_VERTEX_SHADER = /* glsl */ `
  attribute vec3 color;
  varying vec3 vColor;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vColor = color;
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const VEIL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uReveal;
  uniform float uBaseOpacity;
  uniform float uModeFactor;
  uniform float uHighlight;
  uniform float uTime;
  uniform vec3 uEmissive;

  varying vec3 vColor;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  // Delicate hexagonal molecular lattice micro-pattern etched into translucent crystal petals
  float hexLattice(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float edge = max(abs(gv.x), dot(abs(gv), normalize(r)));
    return smoothstep(0.42, 0.49, edge);
  }

  void main() {
    if (uReveal <= 0.002) discard;

    // Progressive base-to-tip crystallization sweep (remapped to 1.06 so vUv.y = 1.0 reaches full 1.0 opacity at completion)
    float revealEdge = uReveal * 1.06;
    float edgeDist = vUv.y - revealEdge;
    if (edgeDist > 0.04) discard;
    float revealMask = 1.0 - smoothstep(-0.04, 0.04, edgeDist);

    // Radiant crystallization wavefront right along growing tip
    float frontGlow = exp(-pow(edgeDist / 0.055, 2.0)) * step(uReveal, 0.992);

    vec3 N = normalize(vNormalWorld);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Dual-directional studio lighting
    vec3 L1 = normalize(vec3(0.55, 0.85, 0.6));
    vec3 L2 = normalize(vec3(-0.65, 0.5, -0.55));
    float diff1 = max(dot(N, L1), 0.0) * 0.68 + 0.32;
    float diff2 = max(dot(N, L2), 0.0) * 0.35;
    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.42;

    // Translucent botanical Fresnel rim sheen
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.4);

    // Subtle molecular benzene hex-grid veining across petal surface
    float hex = hexLattice(vUv * vec2(8.0, 14.0));

    vec3 lit = vColor * (diff1 + diff2) + vec3(spec) * mix(vec3(1.0), uEmissive, 0.4);
    lit += uEmissive * (fresnel * 0.58 + hex * 0.16);
    lit += mix(uEmissive, vec3(0.75, 0.95, 1.0), 0.45) * frontGlow * 1.45;
    lit *= uHighlight;

    // In pure-molecular mode keep only a whisper-delicate crystal Fresnel edge trace
    float pureEdgeAlpha = (fresnel * 0.24 + hex * 0.12) * 0.65;
    float hybridAlpha = uBaseOpacity * (0.64 + fresnel * 0.28 + hex * 0.1);
    float alpha = mix(pureEdgeAlpha, hybridAlpha, uModeFactor);
    alpha = clamp(alpha + frontGlow * 0.55, 0.0, 0.96) * revealMask * mix(0.28, 1.0, uHighlight);

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(lit, alpha);
  }
`;

interface VeilMeshItem {
  key: string;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  scale: number;
  flowerId: FlowerId | 'foundation';
  zone: AnatomicalZone;
  tStart: number;
  tEnd: number;
}

function makeVeilMaterial(emissiveHex: string, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VEIL_VERTEX_SHADER,
    fragmentShader: VEIL_FRAGMENT_SHADER,
    uniforms: {
      uReveal: { value: 0 },
      uBaseOpacity: { value: opacity },
      uModeFactor: { value: 1 },
      uHighlight: { value: 1 },
      uTime: { value: 0 },
      uEmissive: { value: new THREE.Color(emissiveHex) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Translucent crystallographic botanical membranes (petals, coronas, stigmas, stems, leaves)
 * etched with subtle hexagonal molecular lattices and synchronized to molecule arrival.
 */
export const BotanicalVeils = memo(function BotanicalVeils({
  plan,
  progressRef,
  renderMode,
  highlightFlowerId,
  highlightMoleculeId,
}: BotanicalVeilsProps) {
  const items = useMemo<VeilMeshItem[]>(() => {
    const list: VeilMeshItem[] = [];
    const revealLookup = new Map<string, { tStart: number; tEnd: number }>();
    for (const rw of plan.revealWindows) {
      revealLookup.set(`${rw.stemIndex}::${rw.zone}`, {
        tStart: rw.tStart,
        tEnd: rw.tEnd,
      });
    }

    const stemStep = plan.steps[0];
    const leafStep = plan.steps[1] ?? stemStep;

    // Cache one flower-head BufferGeometry set per flowerId (shared cleanly across stems of same species)
    const headCache = new Map<FlowerId, ReturnType<typeof buildFlowerHead>>();
    for (const fId of plan.blueprint.selectedFlowers) {
      headCache.set(fId, buildFlowerHead(fId));
    }

    for (const stem of plan.blueprint.stems) {
      const { stemGeometry, leafGeometry } = buildStemAndLeavesGeometry(stem);

      // Stem mesh
      const stemStart = stemStep ? stemStep.tStart + (stemStep.tEnd - stemStep.tStart) * 0.15 : 0;
      const stemEnd = stemStep ? stemStep.tEnd : 0.12;
      list.push({
        key: `stem-${stem.stemIndex}`,
        geometry: stemGeometry,
        material: makeVeilMaterial('#22c55e', 0.88),
        position: [0, 0, 0],
        quaternion: [0, 0, 0, 1],
        scale: 1,
        flowerId: 'foundation',
        zone: 'stem',
        tStart: stemStart,
        tEnd: stemEnd,
      });

      // Leaves mesh
      if (leafGeometry.attributes.position && leafGeometry.attributes.position.count > 0) {
        const leafStart = leafStep
          ? leafStep.tStart + (leafStep.tEnd - leafStep.tStart) * 0.15
          : 0.08;
        const leafEnd = leafStep ? leafStep.tEnd : 0.2;
        list.push({
          key: `leaf-${stem.stemIndex}`,
          geometry: leafGeometry,
          material: makeVeilMaterial('#34d399', 0.84),
          position: [0, 0, 0],
          quaternion: [0, 0, 0, 1],
          scale: 1,
          flowerId: 'foundation',
          zone: 'leaf',
          tStart: leafStart,
          tEnd: leafEnd,
        });
      } else {
        leafGeometry.dispose();
      }

      // Flower head veil parts
      const headData = headCache.get(stem.flowerId);
      if (!headData) continue;

      const qHead = frameFromDirection(new THREE.Vector3(...stem.headDir), stem.roll);
      const flowerSteps = plan.steps.filter((s) => s.flowerId === stem.flowerId);
      const firstFlowerStep = flowerSteps[0];
      const fallbackStart = firstFlowerStep?.tStart ?? 0.25;
      const fallbackEnd = flowerSteps[flowerSteps.length - 1]?.tEnd ?? 0.9;

      headData.parts.forEach((part, pIdx) => {
        const win = revealLookup.get(`${stem.stemIndex}::${part.zone}`);
        // Structural green calyx/pedicel/axis parts materialize right as the flower begins so petals never float detached
        const tStart = part.revealEarly
          ? fallbackStart
          : win
            ? win.tStart
            : fallbackStart;
        const tEnd = part.revealEarly
          ? (firstFlowerStep?.tEnd ?? fallbackEnd)
          : win
            ? win.tEnd
            : fallbackEnd;
        list.push({
          key: `head-${stem.stemIndex}-${part.zone}-${pIdx}`,
          geometry: part.geometry,
          material: makeVeilMaterial(part.emissiveColor, part.opacity),
          position: stem.headPos,
          quaternion: [qHead.x, qHead.y, qHead.z, qHead.w],
          scale: stem.scale,
          flowerId: stem.flowerId,
          zone: part.zone,
          tStart,
          tEnd,
        });
      });
    }

    return list;
  }, [plan]);

  // Clean GPU disposal on plan switch
  useEffect(() => {
    return () => {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      for (const it of items) {
        it.material.dispose();
        if (!disposedGeos.has(it.geometry)) {
          it.geometry.dispose();
          disposedGeos.add(it.geometry);
        }
      }
    };
  }, [items]);

  const modeSmoothRef = useRef(renderMode === 'hybrid' ? 1 : 0);

  useFrame((state, delta) => {
    const targetMode = renderMode === 'hybrid' ? 1 : 0;
    modeSmoothRef.current = THREE.MathUtils.lerp(
      modeSmoothRef.current,
      targetMode,
      Math.min(1, delta * 7),
    );
    const prog = progressRef.current;
    const elapsed = state.clock.elapsedTime;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const reveal = smoothstep(it.tStart, it.tEnd, prog);
      it.material.uniforms.uReveal.value = reveal;
      it.material.uniforms.uModeFactor.value = modeSmoothRef.current;
      it.material.uniforms.uTime.value = elapsed;

      let hl = 1.0;
      if (highlightMoleculeId) {
        // Dim translucent veils gracefully when spotlighting a specific molecule so its 3D atoms pop!
        hl = 0.24;
      } else if (highlightFlowerId) {
        hl = it.flowerId === highlightFlowerId ? 1.15 : it.flowerId === 'foundation' ? 0.55 : 0.22;
      }
      it.material.uniforms.uHighlight.value = hl;
    }
  });

  return (
    <group name="botanical-crystal-veils">
      {items.map((it) => (
        <mesh
          key={it.key}
          geometry={it.geometry}
          material={it.material}
          position={it.position}
          quaternion={it.quaternion}
          scale={it.scale}
        />
      ))}
    </group>
  );
});
