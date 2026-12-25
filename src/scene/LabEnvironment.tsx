import { memo, useEffect, useMemo } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Procedural optical laboratory environment, studio HDR lightformers,
 * and crystallographic polar-reticle bench disc (zero external network assets).
 */
export const LabEnvironment = memo(function LabEnvironment() {
  const reticleTexture = useMemo(() => {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size / 2;
      const cy = size / 2;
      ctx.clearRect(0, 0, size, size);

      // Subtle radial metallic sheen
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.49);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
      grad.addColorStop(0.32, 'rgba(15, 23, 42, 0.32)');
      grad.addColorStop(0.75, 'rgba(15, 23, 42, 0.12)');
      grad.addColorStop(1, 'rgba(5, 8, 17, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // Concentric optical spectrometer rings
      const radii = [0.14, 0.23, 0.34, 0.45];
      radii.forEach((rf, idx) => {
        ctx.strokeStyle =
          idx === 1 ? 'rgba(56, 189, 248, 0.32)' : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = idx === 1 ? 2 : 1.25;
        ctx.setLineDash(idx === 2 ? [6, 8] : []);
        ctx.beginPath();
        ctx.arc(cx, cy, size * rf, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Degree calibration ticks (every 5°, emphasized every 30°)
      for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const major = deg % 30 === 0;
        const rInner = size * (major ? 0.415 : 0.435);
        const rOuter = size * 0.452;
        ctx.strokeStyle = major
          ? 'rgba(56, 189, 248, 0.42)'
          : 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
        ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
        ctx.stroke();
      }

      // Crosshair axes (subtle crystallographic reference)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const rad = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * size * 0.14, cy + Math.sin(rad) * size * 0.14);
        ctx.lineTo(cx + Math.cos(rad) * size * 0.45, cy + Math.sin(rad) * size * 0.45);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      reticleTexture.dispose();
    };
  }, [reticleTexture]);

  return (
    <>
      <color attach="background" args={['#050812']} />
      <fog attach="fog" args={['#050812', 14, 30]} />

      {/* Studio physical lighting tuned for crystal glass, glossy atoms, and rich botanical petals */}
      <ambientLight intensity={0.42} color="#cbd5e1" />
      <hemisphereLight args={['#e0f2fe', '#0f172a', 0.65]} />

      <directionalLight
        position={[5.5, 9.5, 6.2]}
        intensity={1.75}
        color="#fffbeb"
      />
      <directionalLight
        position={[-6.5, 6.0, -4.5]}
        intensity={0.95}
        color="#7dd3fc"
      />
      <pointLight
        position={[0, 4.4, 3.8]}
        intensity={1.2}
        distance={12}
        decay={2}
        color="#fef3c7"
      />
      <pointLight
        position={[0, 1.2, 0]}
        intensity={0.55}
        distance={6}
        decay={2}
        color="#38bdf8"
      />

      {/* Procedural HDR studio reflections — works 100% offline & on GitHub Pages */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={1.8}
          position={[0, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={10}
          color="#e0f2fe"
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[7, 4, 5]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[6, 8, 1]}
          color="#fef3c7"
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          position={[-7, 5, -4]}
          rotation={[0, (Math.PI * 2) / 3, 0]}
          scale={[6, 8, 1]}
          color="#38bdf8"
        />
        <Lightformer
          form="circle"
          intensity={0.7}
          position={[0, -5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={10}
          color="#1e293b"
        />
      </Environment>

      {/* Optical Laboratory Pedestal & Polar Reticle */}
      <group position={[0, -0.005, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <circleGeometry args={[5.2, 64]} />
          <meshStandardMaterial
            color="#070c18"
            roughness={0.58}
            metalness={0.35}
          />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <planeGeometry args={[9.2, 9.2]} />
          <meshBasicMaterial
            map={reticleTexture}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            opacity={0.72}
          />
        </mesh>

        {/* Precision anodized outer pedestal bevel ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]}>
          <ringGeometry args={[4.12, 4.18, 96]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, 0.004, 0]}
        frames={1}
        resolution={256}
        opacity={0.62}
        scale={7.5}
        blur={2.2}
        far={4.5}
        color="#020617"
      />
    </>
  );
});
