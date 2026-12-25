import { memo, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  CameraPreset,
  ColorMode,
  FlowerId,
  RenderMode,
  SynthesisPlan,
  SynthesisStep,
} from '../types/chemistry';
import { AromaticParticles } from './AromaticParticles';
import { BotanicalVeils } from './BotanicalVeils';
import { HeroMoleculeStage } from './HeroMoleculeStage';
import { LabEnvironment } from './LabEnvironment';
import { LabVessel } from './LabVessel';
import { MolecularCloud } from './MolecularCloud';

interface CameraRigProps {
  preset: CameraPreset;
  presetNonce: number;
  autoRotate: boolean;
}

const CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  'three-quarter': { pos: [0.42, 4.35, 11.1], target: [0.22, 2.95, 0] },
  top: { pos: [0.05, 11.0, 2.4], target: [0, 3.55, 0] },
  macro: { pos: [0.45, 4.45, 4.1], target: [0, 3.9, 0] },
  'low-angle': { pos: [-3.7, 2.25, 8.6], target: [0, 2.9, 0] },
};

function computeResponsiveCameraGoal(
  preset: CameraPreset,
  width: number,
  height: number,
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const cfg = CAMERA_TARGETS[preset];
  const basePos = new THREE.Vector3(...cfg.pos);
  const baseTarget = new THREE.Vector3(...cfg.target);
  const aspect = width / Math.max(1, height);

  if (aspect < 1.15) {
    // On tablet/mobile portrait screens, pull camera smoothly along its view axis
    // and shift target slightly left so BOTH the full bouquet and 3D Hero Chamber fit cleanly inside view!
    const pull = THREE.MathUtils.clamp(1.16 / Math.max(0.38, aspect), 1.0, 1.62);
    if (preset === 'three-quarter') {
      baseTarget.x = width < 640 ? -0.24 : -0.14;
      baseTarget.y = 2.85;
    }
    const offset = basePos.clone().sub(baseTarget).multiplyScalar(pull);
    return { pos: baseTarget.clone().add(offset), target: baseTarget };
  }

  return { pos: basePos, target: baseTarget };
}

function CameraRig({ preset, presetNonce, autoRotate }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isGlidingRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(...CAMERA_TARGETS['three-quarter'].pos));
  const goalTargetRef = useRef(new THREE.Vector3(...CAMERA_TARGETS['three-quarter'].target));

  useEffect(() => {
    const { pos, target } = computeResponsiveCameraGoal(preset, size.width, size.height);
    goalPosRef.current.copy(pos);
    goalTargetRef.current.copy(target);

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      camera.position.copy(pos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(target);
        controlsRef.current.update();
      }
      isGlidingRef.current = false;
    } else {
      isGlidingRef.current = true;
    }
  }, [preset, presetNonce, size.width, size.height, camera]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    if (isGlidingRef.current) {
      const k = 1 - Math.exp(-delta * 5.2);
      camera.position.lerp(goalPosRef.current, k);
      ctrl.target.lerp(goalTargetRef.current, k);
      if (
        camera.position.distanceTo(goalPosRef.current) < 0.03 &&
        ctrl.target.distanceTo(goalTargetRef.current) < 0.03
      ) {
        isGlidingRef.current = false;
      }
    }
    ctrl.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      enablePan
      panSpeed={0.65}
      rotateSpeed={0.85}
      zoomSpeed={0.95}
      minDistance={1.9}
      maxDistance={24}
      minPolarAngle={0.06}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate={autoRotate}
      autoRotateSpeed={0.65}
      target={[0.22, 2.95, 0]}
      onStart={() => {
        // Never fight user drag!
        isGlidingRef.current = false;
      }}
    />
  );
}

interface SimulationDriverProps {
  plan: SynthesisPlan;
  progressRef: React.MutableRefObject<number>;
  isPlayingRef: React.MutableRefObject<boolean>;
  speedRef: React.MutableRefObject<number>;
  onProgressTick: (progress: number, finished: boolean) => void;
}

function SimulationDriver({
  plan,
  progressRef,
  isPlayingRef,
  speedRef,
  onProgressTick,
}: SimulationDriverProps) {
  const accumRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);
    if (isPlayingRef.current && progressRef.current < 1) {
      const step = (dt * speedRef.current) / Math.max(1, plan.totalDurationSeconds);
      const next = Math.min(1, progressRef.current + step);
      progressRef.current = next;

      accumRef.current += dt;
      if (next >= 1) {
        isPlayingRef.current = false;
        accumRef.current = 0;
        onProgressTick(1, true);
      } else if (accumRef.current >= 0.045) {
        accumRef.current = 0;
        onProgressTick(next, false);
      }
    }
  });

  return null;
}

export interface BouquetSceneProps {
  plan: SynthesisPlan;
  progressRef: React.MutableRefObject<number>;
  isPlayingRef: React.MutableRefObject<boolean>;
  speedRef: React.MutableRefObject<number>;
  activeStep: SynthesisStep | null;
  colorMode: ColorMode;
  renderMode: RenderMode;
  cameraPreset: CameraPreset;
  cameraPresetNonce: number;
  autoRotate: boolean;
  highlightMoleculeId: string | null;
  highlightFlowerId: FlowerId | null;
  showHeroLabel: boolean;
  isComplete: boolean;
  onProgressTick: (progress: number, finished: boolean) => void;
}

export const BouquetScene = memo(function BouquetScene({
  plan,
  progressRef,
  isPlayingRef,
  speedRef,
  activeStep,
  colorMode,
  renderMode,
  cameraPreset,
  cameraPresetNonce,
  autoRotate,
  highlightMoleculeId,
  highlightFlowerId,
  showHeroLabel,
  isComplete,
  onProgressTick,
}: BouquetSceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0.42, 4.35, 11.1], fov: 38, near: 0.1, far: 90 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      }}
      className="h-full w-full touch-none"
    >
      <LabEnvironment />

      <SimulationDriver
        plan={plan}
        progressRef={progressRef}
        isPlayingRef={isPlayingRef}
        speedRef={speedRef}
        onProgressTick={onProgressTick}
      />

      {/* Complete 3D Molecular Bouquet Assembly */}
      <group name="bouquet-specimen">
        <LabVessel />
        <BotanicalVeils
          plan={plan}
          progressRef={progressRef}
          renderMode={renderMode}
          highlightFlowerId={highlightFlowerId}
          highlightMoleculeId={highlightMoleculeId}
        />
        <MolecularCloud
          plan={plan}
          progressRef={progressRef}
          isPlayingRef={isPlayingRef}
          colorMode={colorMode}
          highlightMoleculeId={highlightMoleculeId}
          highlightFlowerId={highlightFlowerId}
        />
        <AromaticParticles
          plan={plan}
          progressRef={progressRef}
          isPlayingRef={isPlayingRef}
        />
      </group>

      {/* Active 3D Molecule Chamber showcasing every compound live */}
      <HeroMoleculeStage
        activeStep={activeStep}
        progressRef={progressRef}
        isPlayingRef={isPlayingRef}
        colorMode={colorMode}
        showLabel={showHeroLabel}
        isComplete={isComplete}
      />

      <CameraRig
        preset={cameraPreset}
        presetNonce={cameraPresetNonce}
        autoRotate={autoRotate}
      />

      <EffectComposer multisampling={0}>
        <Bloom
          luminanceThreshold={1.06}
          luminanceSmoothing={0.24}
          intensity={0.72}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.22} darkness={0.44} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
});
