import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { VESSEL_METRICS } from '../bouquet/blueprints';

/**
 * Museum-grade Borosilicate 3.3 Laboratory Volumetric Vessel Vase
 * holding the spiral-gathered molecular bouquet stems.
 */
export const LabVessel = memo(function LabVessel() {
  const { outerGeo, waterGeo, gradRingYs, collarGeo } = useMemo(() => {
    // Smooth borosilicate carafe profile matching VESSEL_METRICS
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.82, 0.0),
      new THREE.Vector2(0.88, 0.05),
      new THREE.Vector2(0.95, 0.25),
      new THREE.Vector2(0.96, 0.58),
      new THREE.Vector2(0.86, 0.98),
      new THREE.Vector2(0.66, 1.45),
      new THREE.Vector2(0.46, 1.82),
      new THREE.Vector2(0.39, VESSEL_METRICS.waistY),
      new THREE.Vector2(0.41, 2.2),
      new THREE.Vector2(0.49, 2.38),
      new THREE.Vector2(0.59, VESSEL_METRICS.rimY),
      new THREE.Vector2(0.565, VESSEL_METRICS.rimY + 0.015),
    ];

    const outer = new THREE.LatheGeometry(pts, 64);
    outer.computeVertexNormals();

    // Translucent aqueous nutrient buffer inside lower flask
    const waterPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.83, 0.06),
      new THREE.Vector2(0.91, 0.28),
      new THREE.Vector2(0.91, 0.56),
      new THREE.Vector2(0.81, 0.96),
      new THREE.Vector2(0.62, VESSEL_METRICS.waterLevelY),
      new THREE.Vector2(0.0, VESSEL_METRICS.waterLevelY),
    ];
    const water = new THREE.LatheGeometry(waterPts, 48);
    water.computeVertexNormals();

    // Etched volumetric lab graduation circles (100mL, 250mL, 400mL)
    const rings: Array<{ y: number; r: number }> = [
      { y: 0.45, r: 0.965 },
      { y: 0.88, r: 0.892 },
      { y: 1.32, r: 0.722 },
      { y: 1.72, r: 0.515 },
    ];

    // Golden-emerald polymer binding ring right at the spiral stem waist
    const collar = new THREE.TorusGeometry(0.31, 0.022, 12, 48);

    return { outerGeo: outer, waterGeo: water, gradRingYs: rings, collarGeo: collar };
  }, []);

  useEffect(() => {
    return () => {
      outerGeo.dispose();
      waterGeo.dispose();
      collarGeo.dispose();
    };
  }, [outerGeo, waterGeo, collarGeo]);

  return (
    <group name="borosilicate-lab-vessel">
      {/* Subtle aqueous laboratory solution inside bottom half */}
      <mesh geometry={waterGeo} renderOrder={1}>
        <meshPhysicalMaterial
          color="#0ea5e9"
          roughness={0.08}
          metalness={0.0}
          transmission={0.78}
          thickness={0.5}
          ior={1.333}
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>

      {/* Meniscus shimmer ring at water surface */}
      <mesh
        position={[0, VESSEL_METRICS.waterLevelY, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <ringGeometry args={[0.57, 0.625, 48]} />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </mesh>

      {/* Primary Borosilicate 3.3 optical crystal glass wall */}
      <mesh geometry={outerGeo} renderOrder={3}>
        <meshPhysicalMaterial
          color="#e0f2fe"
          roughness={0.05}
          metalness={0.04}
          ior={1.47}
          reflectivity={0.92}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Crisp flared optical rim highlight */}
      <mesh
        position={[0, VESSEL_METRICS.rimY, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={4}
      >
        <torusGeometry args={[0.58, 0.012, 10, 64]} />
        <meshStandardMaterial
          color="#bae6fd"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          roughness={0.15}
          metalness={0.4}
        />
      </mesh>

      {/* Base optical ring */}
      <mesh
        position={[0, 0.02, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={4}
      >
        <torusGeometry args={[0.85, 0.014, 10, 64]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive="#38bdf8"
          emissiveIntensity={0.22}
          roughness={0.2}
          metalness={0.6}
        />
      </mesh>

      {/* Etched volumetric mL graduation rings on glass exterior */}
      {gradRingYs.map((ring, idx) => (
        <mesh
          key={idx}
          position={[0, ring.y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={4}
        >
          <torusGeometry args={[ring.r, 0.0045, 6, 48, Math.PI * 0.45]} />
          <meshBasicMaterial
            color="#e2e8f0"
            transparent
            opacity={idx === 1 ? 0.48 : 0.28}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Delicate golden-emerald molecular polymer collar gathering stems at flask neck */}
      <mesh
        geometry={collarGeo}
        position={[0, VESSEL_METRICS.waistY, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#d97706"
          emissiveIntensity={0.35}
          roughness={0.25}
          metalness={0.85}
        />
      </mesh>
    </group>
  );
});
