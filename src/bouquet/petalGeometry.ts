import * as THREE from 'three';
import type { AnatomicalZone, FlowerId, StemBlueprint } from '../types/chemistry';

export interface SurfaceDockPoint {
  pos: [number, number, number];
  quat: [number, number, number, number];
  zone: AnatomicalZone;
  /** Parametric 0..1 position from base to tip for gradient coloring & sequential docking */
  uTip: number;
  /** Subtle per-point scale multiplier */
  scaleFactor: number;
}

export interface BuiltFlowerVeilPart {
  zone: AnatomicalZone;
  geometry: THREE.BufferGeometry;
  baseColor: string;
  tipColor: string;
  emissiveColor: string;
  opacity: number;
  /** Structural green calyx/pedicel/axis parts materialize as soon as the flower begins synthesizing */
  revealEarly?: boolean;
}

export interface BuiltFlowerHeadData {
  parts: BuiltFlowerVeilPart[];
  dockPoints: SurfaceDockPoint[];
}

/** Evaluate Cubic Bezier position and unit tangent at t in [0, 1]. */
export function evalCubicBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number,
): { pos: THREE.Vector3; tangent: THREE.Vector3 } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;

  const pos = new THREE.Vector3()
    .addScaledVector(p0, mt2 * mt)
    .addScaledVector(p1, 3 * mt2 * t)
    .addScaledVector(p2, 3 * mt * t2)
    .addScaledVector(p3, t2 * t);

  const tangent = new THREE.Vector3()
    .addScaledVector(p1.clone().sub(p0), 3 * mt2)
    .addScaledVector(p2.clone().sub(p1), 6 * mt * t)
    .addScaledVector(p3.clone().sub(p2), 3 * t2)
    .normalize();

  return { pos, tangent };
}

/** Build an orthonormal orientation Quaternion whose local +Y points along `upDir` with `roll`. */
export function frameFromDirection(
  upDir: THREE.Vector3,
  roll = 0,
): THREE.Quaternion {
  const y = upDir.clone().normalize();
  const ref = Math.abs(y.y) < 0.94 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const x = new THREE.Vector3().crossVectors(ref, y).normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  if (Math.abs(roll) > 1e-5) {
    const qRoll = new THREE.Quaternion().setFromAxisAngle(y, roll);
    q.premultiply(qRoll);
  }
  return q;
}

/** Helper to merge multiple BufferGeometries with matching position/normal/uv/color attributes. */
function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const col = g.attributes.color;
    const count = pos.count;

    positions.set(pos.array as Float32Array, vOff * 3);
    if (norm) normals.set(norm.array as Float32Array, vOff * 3);
    if (uv) uvs.set(uv.array as Float32Array, vOff * 2);
    if (col) {
      colors.set(col.array as Float32Array, vOff * 3);
    } else {
      for (let k = 0; k < count * 3; k++) colors[vOff * 3 + k] = 1;
    }

    if (g.index) {
      const idxArr = g.index.array;
      for (let k = 0; k < idxArr.length; k++) {
        indices[iOff + k] = idxArr[k] + vOff;
      }
      iOff += idxArr.length;
    } else {
      for (let k = 0; k < count; k++) {
        indices[iOff + k] = vOff + k;
      }
      iOff += count;
    }

    vOff += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

interface ParametricPetalOpts {
  length: number;
  maxWidth: number;
  /** Width power profile along v in [0,1] */
  widthShape: (v: number) => number;
  /** Forward/outward arch profile along length (radians tilt from local +Y toward +Z) */
  archProfile: (v: number) => [number, number]; // returns [y, z] in petal plane
  /** Transverse cupping depth */
  cupDepth: number;
  /** Tip recurve or ruffle */
  ruffleAmp?: number;
  baseColor: THREE.Color;
  tipColor: THREE.Color;
  segU?: number;
  segV?: number;
}

/**
 * Create a high-craft sculpted 3D botanical petal mesh in local space
 * (attached at origin, growing primarily along +Y / +Z) plus exact surface tangent sampler.
 */
function buildSculptedPetal(opts: ParametricPetalOpts): {
  geometry: THREE.BufferGeometry;
  sample: (uNorm: number, vNorm: number) => { pos: THREE.Vector3; normal: THREE.Vector3; tangent: THREE.Vector3 };
} {
  const segU = opts.segU ?? 8;
  const segV = opts.segV ?? 12;
  const ruffle = opts.ruffleAmp ?? 0;

  const evalPoint = (u01: number, v01: number): THREE.Vector3 => {
    const u = u01 * 2 - 1; // [-1, 1]
    const w = opts.maxWidth * 0.5 * opts.widthShape(v01);
    const [py, pz] = opts.archProfile(v01);
    const cup = opts.cupDepth * (1 - u * u) * Math.sin(v01 * Math.PI);
    const edgeRuffle = ruffle * Math.sin(u * Math.PI * 1.5) * v01 * v01;
    const x = u * w;
    const y = py * opts.length;
    const z = pz * opts.length - cup + edgeRuffle;
    return new THREE.Vector3(x, y, z);
  };

  const vertCount = (segU + 1) * (segV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const tmpColor = new THREE.Color();
  let ptr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    tmpColor.copy(opts.baseColor).lerp(opts.tipColor, Math.pow(v, 0.75));
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const p = evalPoint(u, v);
      positions[ptr * 3] = p.x;
      positions[ptr * 3 + 1] = p.y;
      positions[ptr * 3 + 2] = p.z;
      uvs[ptr * 2] = u;
      uvs[ptr * 2 + 1] = v;
      colors[ptr * 3] = tmpColor.r;
      colors[ptr * 3 + 1] = tmpColor.g;
      colors[ptr * 3 + 2] = tmpColor.b;
      ptr++;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const sample = (u01: number, v01: number) => {
    const eps = 0.02;
    const p = evalPoint(u01, v01);
    const pu = evalPoint(Math.min(1, u01 + eps), v01).sub(evalPoint(Math.max(0, u01 - eps), v01));
    const pv = evalPoint(u01, Math.min(1, v01 + eps)).sub(evalPoint(u01, Math.max(0, v01 - eps)));
    const normal = new THREE.Vector3().crossVectors(pv, pu).normalize();
    const tangent = pv.clone().normalize();
    return { pos: p, normal, tangent };
  };

  return { geometry, sample };
}

/** Build a fluted corona cup (for Shiraz Narcissus) or hollow bell. */
function buildCoronaCup(
  baseRadius: number,
  topRadius: number,
  height: number,
  flutes: number,
  baseColor: THREE.Color,
  tipColor: THREE.Color,
): THREE.BufferGeometry {
  const segR = 24;
  const segH = 8;
  const vertCount = (segR + 1) * (segH + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];
  const tmpC = new THREE.Color();

  let ptr = 0;
  for (let ih = 0; ih <= segH; ih++) {
    const v = ih / segH;
    const rBase = THREE.MathUtils.lerp(baseRadius, topRadius, Math.pow(v, 0.72));
    tmpC.copy(baseColor).lerp(tipColor, v);
    for (let ir = 0; ir <= segR; ir++) {
      const u = ir / segR;
      const theta = u * Math.PI * 2;
      const flute = 1 + 0.11 * v * Math.sin(theta * flutes);
      const r = rBase * flute;
      const rimWave = 0.018 * v * Math.cos(theta * flutes);
      positions[ptr * 3] = r * Math.cos(theta);
      positions[ptr * 3 + 1] = v * height + rimWave;
      positions[ptr * 3 + 2] = r * Math.sin(theta);
      uvs[ptr * 2] = u;
      uvs[ptr * 2 + 1] = v;
      colors[ptr * 3] = tmpC.r;
      colors[ptr * 3 + 1] = tmpC.g;
      colors[ptr * 3 + 2] = tmpC.b;
      ptr++;
    }
  }
  for (let ih = 0; ih < segH; ih++) {
    for (let ir = 0; ir < segR; ir++) {
      const a = ih * (segR + 1) + ir;
      const b = a + 1;
      const c = a + (segR + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Build a smoothly tapered curved tube along a 3D curve (for stems, stigmas, pedicels). */
export function buildTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  radialSegs: number,
  baseColor: THREE.Color,
  tipColor: THREE.Color,
): THREE.BufferGeometry {
  const segs = points.length - 1;
  const vertCount = (segs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const tmpC = new THREE.Color();
  let prevNormal = new THREE.Vector3(1, 0, 0);

  let ptr = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = points[i];
    const tan =
      i === 0
        ? points[1].clone().sub(points[0]).normalize()
        : i === segs
          ? points[segs].clone().sub(points[segs - 1]).normalize()
          : points[i + 1].clone().sub(points[i - 1]).normalize();

    if (Math.abs(prevNormal.dot(tan)) > 0.96) {
      prevNormal = Math.abs(tan.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    }
    const binorm = new THREE.Vector3().crossVectors(tan, prevNormal).normalize();
    const norm = new THREE.Vector3().crossVectors(binorm, tan).normalize();
    prevNormal = norm;

    const r = THREE.MathUtils.lerp(rStart, rEnd, t);
    tmpC.copy(baseColor).lerp(tipColor, t);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      positions[ptr * 3] = p.x + r * (ca * norm.x + sa * binorm.x);
      positions[ptr * 3 + 1] = p.y + r * (ca * norm.y + sa * binorm.y);
      positions[ptr * 3 + 2] = p.z + r * (ca * norm.z + sa * binorm.z);
      uvs[ptr * 2] = u;
      uvs[ptr * 2 + 1] = t;
      colors[ptr * 3] = tmpC.r;
      colors[ptr * 3 + 1] = tmpC.g;
      colors[ptr * 3 + 2] = tmpC.b;
      ptr++;
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = a + 1;
      const c = a + (radialSegs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function pushDock(
  list: SurfaceDockPoint[],
  localPos: THREE.Vector3,
  localNormal: THREE.Vector3,
  localTangent: THREE.Vector3,
  transform: THREE.Matrix4,
  zone: AnatomicalZone,
  uTip: number,
  scaleFactor = 1,
): void {
  const pos = localPos.clone().applyMatrix4(transform);
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(transform);
  const n = localNormal.clone().applyMatrix3(normalMatrix).normalize();
  const t = localTangent.clone().applyMatrix3(normalMatrix).normalize();
  const b = new THREE.Vector3().crossVectors(n, t).normalize();
  const orthoT = new THREE.Vector3().crossVectors(b, n).normalize();
  const basis = new THREE.Matrix4().makeBasis(orthoT, n, b);
  const q = new THREE.Quaternion().setFromRotationMatrix(basis);
  list.push({
    pos: [pos.x, pos.y, pos.z],
    quat: [q.x, q.y, q.z, q.w],
    zone,
    uTip,
    scaleFactor,
  });
}

/** Build Stem & Leaves BufferGeometry plus deterministic molecular dock sites along them. */
export function buildStemAndLeavesGeometry(stem: StemBlueprint): {
  stemGeometry: THREE.BufferGeometry;
  leafGeometry: THREE.BufferGeometry;
  stemDocks: SurfaceDockPoint[];
  leafDocks: SurfaceDockPoint[];
} {
  const p0 = new THREE.Vector3(...stem.basePos);
  const p1 = new THREE.Vector3(...stem.waistPos);
  const p2 = new THREE.Vector3(...stem.archPos);
  const p3 = new THREE.Vector3(...stem.headPos);

  const curvePts: THREE.Vector3[] = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    curvePts.push(evalCubicBezier(p0, p1, p2, p3, i / steps).pos);
  }

  const stemBaseCol = new THREE.Color('#0c4a2e');
  const stemTipCol = new THREE.Color('#16a34a');
  const stemGeometry = buildTaperedTube(
    curvePts,
    0.036 * stem.scale,
    0.025 * stem.scale,
    8,
    stemBaseCol,
    stemTipCol,
  );

  const stemDocks: SurfaceDockPoint[] = [];
  // Dock glucose/cellulose units along upper stem (visible above and inside clear vessel)
  const dockTs = [0.22, 0.42, 0.62, 0.78, 0.91];
  for (let i = 0; i < dockTs.length; i++) {
    const t = dockTs[i];
    const { pos, tangent } = evalCubicBezier(p0, p1, p2, p3, t);
    const q = frameFromDirection(tangent, i * 1.25);
    stemDocks.push({
      pos: [pos.x, pos.y, pos.z],
      quat: [q.x, q.y, q.z, q.w],
      zone: 'stem',
      uTip: t,
      scaleFactor: 0.72,
    });
  }

  // Build graceful lanceolate botanical leaves along stem
  const leafGeos: THREE.BufferGeometry[] = [];
  const leafDocks: SurfaceDockPoint[] = [];
  const leafBase = new THREE.Color('#065f46');
  const leafTip = new THREE.Color('#34d399');

  for (const lf of stem.leaves) {
    const { pos, tangent } = evalCubicBezier(p0, p1, p2, p3, lf.tOnStem);
    const petal = buildSculptedPetal({
      length: lf.length,
      maxWidth: lf.width,
      widthShape: (v) => Math.sin(Math.pow(v, 0.72) * Math.PI),
      archProfile: (v) => [
        v * Math.cos(lf.pitch) - 0.18 * lf.curve * v * v,
        v * Math.sin(lf.pitch) + 0.36 * lf.curve * v * v,
      ],
      cupDepth: 0.035,
      baseColor: leafBase,
      tipColor: leafTip,
      segU: 6,
      segV: 10,
    });

    const stemFrame = frameFromDirection(tangent, lf.azimuth);
    const mat = new THREE.Matrix4().compose(
      pos,
      stemFrame,
      new THREE.Vector3(1, 1, 1),
    );
    petal.geometry.applyMatrix4(mat);
    leafGeos.push(petal.geometry);

    // Dock Chlorophyll a units gracefully along leaf blade
    for (const v of [0.32, 0.66]) {
      const s = petal.sample(0.5, v);
      pushDock(leafDocks, s.pos, s.normal, s.tangent, mat, 'leaf', v, 0.88);
    }
  }

  const leafGeometry =
    leafGeos.length > 0
      ? mergeGeometries(leafGeos)
      : new THREE.BufferGeometry();

  return { stemGeometry, leafGeometry, stemDocks, leafDocks };
}

/**
 * Construct the full procedural 3D floral geometry & exact surface molecular dock sites
 * for any of the 6 iconic Iranian flowers in local flower-head coordinates
 * (attached at [0,0,0], growing along +Y).
 */
export function buildFlowerHead(flowerId: FlowerId): BuiltFlowerHeadData {
  switch (flowerId) {
    case 'narges':
      return buildNargesHead();
    case 'mohammadi':
      return buildMohammadiHead();
    case 'laleh':
      return buildLalehHead();
    case 'zaferan':
      return buildZaferanHead();
    case 'sonbol':
      return buildSonbolHead();
    case 'yasaman':
      return buildYasamanHead();
  }
}

/** 1. Shiraz Narcissus (Narcissus tazetta): Umbel of 3 star florets with golden fluted corona cup. */
function buildNargesHead(): BuiltFlowerHeadData {
  const tepalGeos: THREE.BufferGeometry[] = [];
  const coronaGeos: THREE.BufferGeometry[] = [];
  const coreGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const floretSpecs = [
    { offset: new THREE.Vector3(0, 0.18, 0), tiltX: 0.14, rotY: 0.2, scale: 1.0 },
    { offset: new THREE.Vector3(0.27, 0.02, 0.14), tiltX: 0.42, rotY: 2.1, scale: 0.84 },
    { offset: new THREE.Vector3(-0.26, 0.04, 0.12), tiltX: 0.38, rotY: -2.0, scale: 0.82 },
  ];

  const ivoryBase = new THREE.Color('#fefce8');
  const ivoryTip = new THREE.Color('#ffffff');
  const goldBase = new THREE.Color('#d97706');
  const goldTip = new THREE.Color('#fbbf24');
  const greenBase = new THREE.Color('#15803d');
  const greenTip = new THREE.Color('#4ade80');

  for (let fi = 0; fi < floretSpecs.length; fi++) {
    const fl = floretSpecs[fi];
    const flQuat = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(fl.tiltX, fl.rotY, 0, 'YXZ'));
    const flMat = new THREE.Matrix4().compose(
      fl.offset,
      flQuat,
      new THREE.Vector3(fl.scale, fl.scale, fl.scale),
    );

    // Delicate pedicel connecting stem apex to floret
    if (fi > 0) {
      const mid = fl.offset.clone().multiplyScalar(0.55);
      mid.y += 0.05;
      coreGeos.push(
        buildTaperedTube(
          [new THREE.Vector3(0, -0.04, 0), mid, fl.offset.clone()],
          0.015,
          0.012,
          6,
          greenBase,
          greenTip,
        ),
      );
    }

    // 6 starry pointed-ovate white tepals (2 alternating whorls of 3)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + (i % 2) * 0.02;
      const lift = i % 2 === 0 ? 0.032 : 0.0;
      const petal = buildSculptedPetal({
        length: 0.41,
        maxWidth: 0.21,
        widthShape: (v) => Math.sin(Math.pow(v, 0.78) * Math.PI) * (1 - 0.14 * v),
        archProfile: (v) => [0.16 * Math.sin(v * Math.PI * 0.82) + lift, v * 0.96],
        cupDepth: 0.026,
        baseColor: ivoryBase,
        tipColor: ivoryTip,
        segU: 6,
        segV: 9,
      });

      const pMat = new THREE.Matrix4()
        .copy(flMat)
        .multiply(new THREE.Matrix4().makeRotationY(ang));
      petal.geometry.applyMatrix4(pMat);
      tepalGeos.push(petal.geometry);

      // Dock Benzyl Acetate & beta-Ocimene along tepals
      const vSample = fi === 0 ? [0.42, 0.76] : [0.58];
      for (const v of vSample) {
        const s = petal.sample(0.5, v);
        pushDock(dockPoints, s.pos, s.normal, s.tangent, pMat, 'petal', v, 0.88);
      }
    }

    // Golden-amber fluted corona trumpet cup
    const cup = buildCoronaCup(0.072, 0.142, 0.148, 12, goldBase, goldTip);
    const cupMat = new THREE.Matrix4()
      .copy(flMat)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0));
    cup.applyMatrix4(cupMat);
    coronaGeos.push(cup);

    // Dock Lutein around golden corona rim
    const rimCount = fi === 0 ? 4 : 2;
    for (let k = 0; k < rimCount; k++) {
      const theta = (k * Math.PI * 2) / rimCount + fi * 0.6;
      const p = new THREE.Vector3(0.13 * Math.cos(theta), 0.115, 0.13 * Math.sin(theta));
      const n = new THREE.Vector3(Math.cos(theta), 0.35, Math.sin(theta)).normalize();
      const t = new THREE.Vector3(-Math.sin(theta), 0, Math.cos(theta));
      pushDock(dockPoints, p, n, t, cupMat, 'corona', 0.85, 0.58);
    }

    // Central golden pistil/stamen core (Indole)
    const coreP = new THREE.Vector3(0, 0.075, 0);
    pushDock(
      dockPoints,
      coreP,
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(1, 0, 0),
      cupMat,
      'core',
      0.9,
      0.85,
    );
  }

  return {
    parts: [
      {
        zone: 'petal',
        geometry: mergeGeometries(tepalGeos),
        baseColor: '#fefce8',
        tipColor: '#ffffff',
        emissiveColor: '#fef9c3',
        opacity: 0.78,
      },
      {
        zone: 'corona',
        geometry: mergeGeometries(coronaGeos),
        baseColor: '#d97706',
        tipColor: '#fbbf24',
        emissiveColor: '#f59e0b',
        opacity: 0.86,
      },
      ...(coreGeos.length > 0
        ? [
            {
              zone: 'core' as AnatomicalZone,
              geometry: mergeGeometries(coreGeos),
              baseColor: '#15803d',
              tipColor: '#4ade80',
              emissiveColor: '#22c55e',
              opacity: 0.82,
              revealEarly: true,
            },
          ]
        : []),
    ],
    dockPoints,
  };
}

/** 2. Kashan Damask Rose (Rosa x damascena): Sculpted Fibonacci-spiral 26-petal velvety rose chalice. */
function buildMohammadiHead(): BuiltFlowerHeadData {
  const petalGeos: THREE.BufferGeometry[] = [];
  const coreGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const goldenAngle = 2.399963229728653; // 137.508°
  const totalPetals = 26;

  const deepCrimson = new THREE.Color('#6b0f2c');
  const velvetRose = new THREE.Color('#db2777');
  const blushPink = new THREE.Color('#fbcfe8');

  for (let i = 0; i < totalPetals; i++) {
    const ringT = i / (totalPetals - 1); // 0 tight high coiled bud heart -> 1 lush recurved outer rose petals
    const angle = i * goldenAngle;
    const radiusOffset = 0.018 + Math.pow(ringT, 1.15) * 0.145;
    const petalLen = 0.34 + ringT * 0.23;
    const petalW = 0.22 + ringT * 0.28;
    // Iconic rose profile: inner heart upright & tightly coiled, mid petals cupped chalice, outer petals gently opening
    const openSpread = 0.08 + Math.pow(ringT, 1.25) * 0.62;

    const baseCol = deepCrimson.clone().lerp(velvetRose, 0.18 + ringT * 0.48);
    const tipCol = velvetRose.clone().lerp(blushPink, 0.2 + ringT * 0.74);

    const petal = buildSculptedPetal({
      length: petalLen,
      maxWidth: petalW,
      // Broad velvety damask rose heart-crown
      widthShape: (v) => Math.pow(Math.sin(Math.pow(v, 0.56) * Math.PI), 0.58),
      archProfile: (v) => {
        // Vertical cupped goblet belly + classic reflexed rolled rose lip near top edge of mid/outer petals
        const belly = openSpread * Math.pow(v, 0.9);
        const lipRoll =
          ringT > 0.32
            ? 0.44 * Math.pow(ringT, 0.8) * Math.pow(Math.max(0, v - 0.56) / 0.44, 1.9)
            : -0.18 * v * v;
        const theta = belly + lipRoll;
        return [Math.cos(theta) * v * 1.04, Math.sin(theta) * v * 0.84 + 0.03 * v];
      },
      cupDepth: 0.118 * (1 - ringT * 0.25),
      ruffleAmp: 0.016 * ringT,
      baseColor: baseCol,
      tipColor: tipCol,
      segU: 8,
      segV: 11,
    });

    const pMat = new THREE.Matrix4()
      .makeRotationY(angle)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.065 * (1 - ringT), radiusOffset));

    petal.geometry.applyMatrix4(pMat);
    petalGeos.push(petal.geometry);

    // Dock Cyanidin, Citronellol, Geraniol, and beta-Damascenone across rose spiral
    const sampleVs = i % 2 === 0 ? [0.48, 0.8] : [0.64];
    for (const v of sampleVs) {
      const s = petal.sample(0.5, v);
      pushDock(
        dockPoints,
        s.pos,
        s.normal,
        s.tangent,
        pMat,
        i < 6 ? 'core' : 'petal',
        ringT * 0.5 + v * 0.5,
        0.78 + ringT * 0.22,
      );
    }
  }

  // 5 emerald calyx sepals underneath the rose head
  const sepBase = new THREE.Color('#065f46');
  const sepTip = new THREE.Color('#22c55e');
  for (let s = 0; s < 5; s++) {
    const ang = (s * Math.PI * 2) / 5 + 0.3;
    const sep = buildSculptedPetal({
      length: 0.32,
      maxWidth: 0.1,
      widthShape: (v) => Math.sin(Math.pow(v, 0.55) * Math.PI) * (1 - 0.35 * v),
      archProfile: (v) => [-0.15 * v * v, v * 0.95],
      cupDepth: 0.015,
      baseColor: sepBase,
      tipColor: sepTip,
      segU: 4,
      segV: 6,
    });
    const m = new THREE.Matrix4()
      .makeRotationY(ang)
      .multiply(new THREE.Matrix4().makeTranslation(0, -0.02, 0.05));
    sep.geometry.applyMatrix4(m);
    coreGeos.push(sep.geometry);
  }

  return {
    parts: [
      {
        zone: 'petal',
        geometry: mergeGeometries(petalGeos),
        baseColor: '#9d174d',
        tipColor: '#f9a8d4',
        emissiveColor: '#ec4899',
        opacity: 0.76,
      },
      {
        zone: 'core',
        geometry: mergeGeometries(coreGeos),
        baseColor: '#065f46',
        tipColor: '#22c55e',
        emissiveColor: '#10b981',
        opacity: 0.82,
        revealEarly: true,
      },
    ],
    dockPoints,
  };
}

/** 3. Persian Tulip (Tulipa gesneriana): Proud ruby-scarlet chalice with golden-obsidian core. */
function buildLalehHead(): BuiltFlowerHeadData {
  const petalGeos: THREE.BufferGeometry[] = [];
  const coreGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const basalDark = new THREE.Color('#7f1d1d');
  const rubyRed = new THREE.Color('#dc2626');
  const flameOrange = new THREE.Color('#fb923c');

  // 6 broad overlapping goblet petals (3 inner + 3 outer)
  for (let i = 0; i < 6; i++) {
    const isOuter = i >= 3;
    const ang = (i % 3) * ((Math.PI * 2) / 3) + (isOuter ? Math.PI / 3 : 0);
    const rOff = isOuter ? 0.068 : 0.044;

    const petal = buildSculptedPetal({
      length: isOuter ? 0.68 : 0.64,
      maxWidth: isOuter ? 0.39 : 0.35,
      widthShape: (v) => Math.pow(Math.sin(Math.pow(v, 0.74) * Math.PI), 0.72),
      archProfile: (v) => {
        // Classic tulip goblet: swells gracefully outward in belly, then curves upright/slightly inward at tip!
        const belly = Math.sin(v * Math.PI * 0.88) * (isOuter ? 0.36 : 0.31) + 0.1 * v;
        return [v * 0.96, belly];
      },
      cupDepth: 0.09,
      baseColor: basalDark.clone().lerp(rubyRed, 0.35),
      tipColor: rubyRed.clone().lerp(flameOrange, isOuter ? 0.45 : 0.25),
      segU: 8,
      segV: 12,
    });

    const pMat = new THREE.Matrix4()
      .makeRotationY(ang)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, rOff));
    petal.geometry.applyMatrix4(pMat);
    petalGeos.push(petal.geometry);

    // Dense molecular lattice across tulip chalice
    const uvGrid: Array<[number, number]> = [
      [0.32, 0.35],
      [0.68, 0.35],
      [0.5, 0.58],
      [0.35, 0.78],
      [0.65, 0.78],
    ];
    for (const [u, v] of uvGrid) {
      const s = petal.sample(u, v);
      pushDock(dockPoints, s.pos, s.normal, s.tangent, pMat, 'petal', v, 0.9);
    }
  }

  // 6 proud dark-gold stamens inside the goblet (Quercetin core!)
  const stamBase = new THREE.Color('#ca8a04');
  const stamTip = new THREE.Color('#fef08a');
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3;
    const pts = [
      new THREE.Vector3(0.03 * Math.cos(theta), 0.04, 0.03 * Math.sin(theta)),
      new THREE.Vector3(0.08 * Math.cos(theta), 0.22, 0.08 * Math.sin(theta)),
      new THREE.Vector3(0.065 * Math.cos(theta), 0.36, 0.065 * Math.sin(theta)),
    ];
    coreGeos.push(buildTaperedTube(pts, 0.012, 0.022, 6, stamBase, stamTip));
    if (k % 2 === 0) {
      pushDock(
        dockPoints,
        pts[2],
        new THREE.Vector3(Math.cos(theta), 0.6, Math.sin(theta)).normalize(),
        new THREE.Vector3(0, 1, 0),
        new THREE.Matrix4(),
        'core',
        0.7,
        0.72,
      );
    }
  }

  return {
    parts: [
      {
        zone: 'petal',
        geometry: mergeGeometries(petalGeos),
        baseColor: '#991b1b',
        tipColor: '#fb923c',
        emissiveColor: '#ef4444',
        opacity: 0.76,
      },
      {
        zone: 'core',
        geometry: mergeGeometries(coreGeos),
        baseColor: '#eab308',
        tipColor: '#fef08a',
        emissiveColor: '#facc15',
        opacity: 0.88,
      },
    ],
    dockPoints,
  };
}

/** 4. Persian Saffron Crocus (Crocus sativus): Royal violet chalice + 3 dramatic crimson arching stigmas. */
function buildZaferanHead(): BuiltFlowerHeadData {
  const petalGeos: THREE.BufferGeometry[] = [];
  const stigmaGeos: THREE.BufferGeometry[] = [];
  const antherGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const deepViolet = new THREE.Color('#5b21b6');
  const amethyst = new THREE.Color('#8b5cf6');
  const lilacGlow = new THREE.Color('#ddd6fe');

  // 6 luminous open elliptical tepals
  for (let i = 0; i < 6; i++) {
    const isOuter = i >= 3;
    const ang = (i % 3) * ((Math.PI * 2) / 3) + (isOuter ? Math.PI / 3 : 0);

    const petal = buildSculptedPetal({
      length: isOuter ? 0.62 : 0.58,
      maxWidth: 0.29,
      widthShape: (v) => Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78),
      archProfile: (v) => {
        const open = (isOuter ? 0.72 : 0.58) * Math.pow(v, 0.92);
        return [Math.cos(open) * v * 0.96, Math.sin(open) * v * 0.98];
      },
      cupDepth: 0.055,
      baseColor: deepViolet.clone().lerp(amethyst, 0.4),
      tipColor: amethyst.clone().lerp(lilacGlow, 0.65),
      segU: 7,
      segV: 10,
    });

    const pMat = new THREE.Matrix4()
      .makeRotationY(ang)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.025));
    petal.geometry.applyMatrix4(pMat);
    petalGeos.push(petal.geometry);

    for (const [u, v] of [
      [0.38, 0.42],
      [0.62, 0.58],
      [0.5, 0.82],
    ] as Array<[number, number]>) {
      const s = petal.sample(u, v);
      pushDock(dockPoints, s.pos, s.normal, s.tangent, pMat, 'petal', v, 0.86);
    }
  }

  // 3 unmistakable blazing crimson-scarlet arching saffron stigmas (Crocetin & Safranal!)
  const stigBase = new THREE.Color('#f59e0b');
  const stigTip = new THREE.Color('#e11d48');
  for (let k = 0; k < 3; k++) {
    const theta = (k * Math.PI * 2) / 3 + 0.52;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const r = 0.015 + 0.34 * Math.pow(t, 1.45);
      const y = 0.04 + 0.56 * Math.sin(t * Math.PI * 0.66) - 0.09 * Math.max(0, t - 0.65);
      pts.push(new THREE.Vector3(r * ca, y, r * sa));
    }
    // Trumpet-flared stigma tip!
    stigmaGeos.push(buildTaperedTube(pts, 0.008, 0.026, 7, stigBase, stigTip));

    // Dock Crocetin & Safranal directly along the crimson stigmas!
    for (const idx of [5, 9, 12]) {
      const p = pts[idx];
      const tan = pts[Math.min(12, idx + 1)].clone().sub(pts[Math.max(0, idx - 1)]).normalize();
      const norm = new THREE.Vector3(ca, 0.4, sa).normalize();
      pushDock(
        dockPoints,
        p,
        norm,
        tan,
        new THREE.Matrix4(),
        'stigma',
        idx / 12,
        idx === 12 ? 0.72 : 0.62,
      );
    }
  }

  // 3 upright golden yellow anthers
  const anthBase = new THREE.Color('#d97706');
  const anthTip = new THREE.Color('#fde047');
  for (let k = 0; k < 3; k++) {
    const theta = (k * Math.PI * 2) / 3;
    const pts = [
      new THREE.Vector3(0.02 * Math.cos(theta), 0.05, 0.02 * Math.sin(theta)),
      new THREE.Vector3(0.065 * Math.cos(theta), 0.26, 0.065 * Math.sin(theta)),
      new THREE.Vector3(0.08 * Math.cos(theta), 0.4, 0.08 * Math.sin(theta)),
    ];
    antherGeos.push(buildTaperedTube(pts, 0.01, 0.02, 6, anthBase, anthTip));
  }

  return {
    parts: [
      {
        zone: 'petal',
        geometry: mergeGeometries(petalGeos),
        baseColor: '#6d28d9',
        tipColor: '#ddd6fe',
        emissiveColor: '#8b5cf6',
        opacity: 0.72,
      },
      {
        zone: 'stigma',
        geometry: mergeGeometries(stigmaGeos),
        baseColor: '#f59e0b',
        tipColor: '#e11d48',
        emissiveColor: '#f43f5e',
        opacity: 0.94,
      },
      {
        zone: 'core',
        geometry: mergeGeometries(antherGeos),
        baseColor: '#d97706',
        tipColor: '#fde047',
        emissiveColor: '#facc15',
        opacity: 0.9,
      },
    ],
    dockPoints,
  };
}

/** 5. Persian Hyacinth (Hyacinthus orientalis): Architectural sapphire spire of 22 spiraling star florets. */
function buildSonbolHead(): BuiltFlowerHeadData {
  const floretGeos: THREE.BufferGeometry[] = [];
  const axisGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const spireHeight = 1.32;
  const goldenAngle = 2.399963229728653;

  // Central green-indigo raceme axis (base matches stem apex radius smoothly with zero step)
  axisGeos.push(
    buildTaperedTube(
      [
        new THREE.Vector3(0, -0.05, 0),
        new THREE.Vector3(0, spireHeight * 0.5, 0),
        new THREE.Vector3(0, spireHeight, 0),
      ],
      0.026,
      0.013,
      7,
      new THREE.Color('#047857'),
      new THREE.Color('#3b82f6'),
    ),
  );

  const deepSapphire = new THREE.Color('#1e3a8a');
  const cobaltBlue = new THREE.Color('#2563eb');
  const periwinkle = new THREE.Color('#93c5fd');

  const floretCount = 22;
  for (let f = 0; f < floretCount; f++) {
    const tH = f / (floretCount - 1); // 0 bottom -> 1 spire tip
    const y = 0.08 + tH * (spireHeight - 0.1);
    const theta = f * goldenAngle;
    const radialDist = 0.08 + (1 - tH * 0.65) * 0.14;
    const floretScale = 0.95 - tH * 0.42;

    const dirOut = new THREE.Vector3(
      Math.cos(theta),
      0.18 + tH * 0.68,
      Math.sin(theta),
    ).normalize();
    const flPos = new THREE.Vector3(
      radialDist * Math.cos(theta),
      y,
      radialDist * Math.sin(theta),
    );
    const flQuat = frameFromDirection(dirOut, f * 0.4);
    const flMat = new THREE.Matrix4().compose(
      flPos,
      flQuat,
      new THREE.Vector3(floretScale, floretScale, floretScale),
    );

    const bCol = deepSapphire.clone().lerp(cobaltBlue, 0.35 + tH * 0.45);
    const tCol = cobaltBlue.clone().lerp(periwinkle, 0.45 + tH * 0.5);

    // Each hyacinth floret is a 6-pointed miniature reflexed star!
    for (let p = 0; p < 6; p++) {
      const pAng = (p * Math.PI) / 3;
      const starPetal = buildSculptedPetal({
        length: 0.165,
        maxWidth: 0.068,
        widthShape: (v) => Math.sin(Math.pow(v, 0.65) * Math.PI),
        archProfile: (v) => [
          0.08 + 0.06 * Math.sin(v * Math.PI * 0.8),
          0.04 + v * 0.92,
        ],
        cupDepth: 0.012,
        baseColor: bCol,
        tipColor: tCol,
        segU: 4,
        segV: 5,
      });
      const pm = new THREE.Matrix4()
        .copy(flMat)
        .multiply(new THREE.Matrix4().makeRotationY(pAng));
      starPetal.geometry.applyMatrix4(pm);
      floretGeos.push(starPetal.geometry);
    }

    // Dock Petunidin, Phenylacetaldehyde, Cinnamyl Alcohol, alpha-Pinene onto florets!
    const isApex = tH > 0.78;
    pushDock(
      dockPoints,
      new THREE.Vector3(0, 0.09, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(1, 0, 0),
      flMat,
      isApex ? 'core' : 'floret',
      tH,
      0.86 * floretScale,
    );
  }

  return {
    parts: [
      {
        zone: 'floret',
        geometry: mergeGeometries(floretGeos),
        baseColor: '#1d4ed8',
        tipColor: '#93c5fd',
        emissiveColor: '#3b82f6',
        opacity: 0.8,
      },
      {
        zone: 'core',
        geometry: mergeGeometries(axisGeos),
        baseColor: '#047857',
        tipColor: '#60a5fa',
        emissiveColor: '#38bdf8',
        opacity: 0.85,
        revealEarly: true,
      },
    ],
    dockPoints,
  };
}

/** 6. Persian Jasmine (Jasminum officinale): Graceful arching spray of 5 starry pinwheel blossoms. */
function buildYasamanHead(): BuiltFlowerHeadData {
  const petalGeos: THREE.BufferGeometry[] = [];
  const coreGeos: THREE.BufferGeometry[] = [];
  const dockPoints: SurfaceDockPoint[] = [];

  const pearlBase = new THREE.Color('#fef9c3');
  const pearlTip = new THREE.Color('#ffffff');
  const jadeBase = new THREE.Color('#059669');
  const jadeTip = new THREE.Color('#6ee7b7');

  const blossoms = [
    { pos: new THREE.Vector3(0, 0.36, 0.05), dir: new THREE.Vector3(0.08, 0.95, 0.28), scale: 1.0 },
    { pos: new THREE.Vector3(0.28, 0.22, 0.14), dir: new THREE.Vector3(0.55, 0.65, 0.52), scale: 0.88 },
    { pos: new THREE.Vector3(-0.27, 0.24, 0.12), dir: new THREE.Vector3(-0.55, 0.68, 0.48), scale: 0.86 },
    { pos: new THREE.Vector3(0.14, 0.06, -0.22), dir: new THREE.Vector3(0.32, 0.62, -0.7), scale: 0.78 },
    { pos: new THREE.Vector3(-0.14, 0.08, 0.26), dir: new THREE.Vector3(-0.3, 0.55, 0.78), scale: 0.8 },
  ];

  for (let bi = 0; bi < blossoms.length; bi++) {
    const bl = blossoms[bi];
    const dir = bl.dir.clone().normalize();
    const blQuat = frameFromDirection(dir, bi * 0.7);
    const blMat = new THREE.Matrix4().compose(
      bl.pos,
      blQuat,
      new THREE.Vector3(bl.scale, bl.scale, bl.scale),
    );

    // Slender emerald-jade pedicel & jasmine corolla tube
    const mid = bl.pos.clone().multiplyScalar(0.5);
    mid.y -= 0.03;
    coreGeos.push(
      buildTaperedTube(
        [new THREE.Vector3(0, -0.04, 0), mid, bl.pos.clone()],
        0.013,
        0.014,
        6,
        jadeBase,
        jadeTip,
      ),
    );

    // 5 slender pinwheel-twisted starry white-champagne petals!
    for (let p = 0; p < 5; p++) {
      const pAng = (p * Math.PI * 2) / 5;
      const petal = buildSculptedPetal({
        length: 0.27,
        maxWidth: 0.1,
        widthShape: (v) => Math.sin(Math.pow(v, 0.62) * Math.PI) * (1 - 0.15 * v),
        archProfile: (v) => [0.06 + 0.05 * Math.sin(v * Math.PI), v * 0.98],
        cupDepth: 0.01,
        ruffleAmp: 0.012,
        baseColor: pearlBase,
        tipColor: pearlTip,
        segU: 5,
        segV: 8,
      });

      const pm = new THREE.Matrix4()
        .copy(blMat)
        .multiply(new THREE.Matrix4().makeRotationY(pAng))
        .multiply(new THREE.Matrix4().makeRotationZ(0.16)); // delicate jasmine pinwheel twist!
      petal.geometry.applyMatrix4(pm);
      petalGeos.push(petal.geometry);

      if (bi < 3 || p % 2 === 0) {
        const s = petal.sample(0.5, 0.62);
        pushDock(dockPoints, s.pos, s.normal, s.tangent, pm, 'petal', 0.62, 0.76 * bl.scale);
      }
    }

    // Warm golden-citrine nectar heart (Methyl Jasmonate!)
    pushDock(
      dockPoints,
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(1, 0, 0),
      blMat,
      'core',
      0.85,
      0.75 * bl.scale,
    );
  }

  return {
    parts: [
      {
        zone: 'petal',
        geometry: mergeGeometries(petalGeos),
        baseColor: '#fef9c3',
        tipColor: '#ffffff',
        emissiveColor: '#fef08a',
        opacity: 0.8,
      },
      {
        zone: 'core',
        geometry: mergeGeometries(coreGeos),
        baseColor: '#059669',
        tipColor: '#a7f3d0',
        emissiveColor: '#34d399',
        opacity: 0.85,
        revealEarly: true,
      },
    ],
    dockPoints,
  };
}
