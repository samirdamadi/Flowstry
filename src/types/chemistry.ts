export type ElementSymbol = 'C' | 'H' | 'O' | 'N' | 'Mg';

export type FlowerId =
  | 'narges'
  | 'mohammadi'
  | 'laleh'
  | 'zaferan'
  | 'sonbol'
  | 'yasaman';

export type MoleculeRole = 'structure' | 'pigment' | 'aroma' | 'accent';

export type AnatomicalZone =
  | 'stem'
  | 'leaf'
  | 'petal'
  | 'corona'
  | 'stigma'
  | 'core'
  | 'floret';

export type ColorMode = 'botanical' | 'cpk';
export type RenderMode = 'hybrid' | 'pure-molecular';
export type CameraPreset = 'three-quarter' | 'top' | 'macro' | 'low-angle';

export interface Atom3D {
  element: ElementSymbol;
  pos: [number, number, number];
  /** Optional integer formal charge (e.g., +1 on flavylium O+, +2 on Mg2+, -1 on chlorin N-) */
  charge?: number;
}

export interface Bond3D {
  from: number;
  to: number;
  order: 1 | 2 | 3 | 1.5;
}

export interface MoleculeSpec {
  id: string;
  nameFa: string;
  nameEn: string;
  iupac: string;
  pubchemCid: number;
  pdbId?: string;
  casNumber: string;
  inchiKey: string;
  smiles: string;
  source3d: string;
  formula: string;
  formulaCounts: Partial<Record<ElementSymbol, number>>;
  charge?: number;
  molarMass: number;
  categoryFa: string;
  role: MoleculeRole;
  roleFa: string;
  targetZone: AnatomicalZone;
  descriptionFa: string;
  botanicalColor: string;
  secondaryColor: string;
  emissiveTint: string;
  atoms: Atom3D[];
  bonds: Bond3D[];
  /** Heavy-atom skeletal subset for ultra-dense instanced petal lattices */
  microAtoms: Atom3D[];
  microBonds: Bond3D[];
  /** Bounding radius of normalized molecule */
  radius: number;
}

export interface FlowerSpecies {
  id: FlowerId;
  bit: number;
  nameFa: string;
  nameEn: string;
  scientificName: string;
  familyFa: string;
  originFa: string;
  taglineFa: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  stemColor: string;
  headRadius: number;
  tierWeight: number; // height priority
  moleculeIds: string[];
}

export interface StemBlueprint {
  stemIndex: number;
  flowerId: FlowerId;
  /** Bottom inside crystal vessel */
  basePos: [number, number, number];
  /** Gathered spiral waist knot inside flask neck */
  waistPos: [number, number, number];
  /** Mid-arch control point */
  archPos: [number, number, number];
  /** Flower head attachment position */
  headPos: [number, number, number];
  /** Unit normal direction the blossom faces */
  headDir: [number, number, number];
  /** Roll around headDir */
  roll: number;
  /** Scale multiplier for organic size variation */
  scale: number;
  /** Leaf placements attached along this stem */
  leaves: LeafBlueprint[];
}

export interface LeafBlueprint {
  tOnStem: number;
  azimuth: number;
  pitch: number;
  length: number;
  width: number;
  curve: number;
}

export interface BouquetBlueprint {
  mask: number;
  selectedFlowers: FlowerId[];
  stems: StemBlueprint[];
  signature: string;
}

export interface SynthesisStep {
  index: number;
  moleculeId: string;
  flowerId: FlowerId | 'foundation';
  titleFa: string;
  subtitleFa: string;
  tStart: number;
  tEnd: number;
  color: string;
  unitCount: number;
  /** Center point of the target zone for camera / hero emitter guidance */
  targetCenter: [number, number, number];
}

export interface MolecularUnitPlan {
  unitIndex: number;
  moleculeId: string;
  flowerId: FlowerId | 'foundation';
  stemIndex: number;
  zone: AnatomicalZone;
  stepIndex: number;
  /** Origin emitted from Hero synthesis stage */
  emitPos: [number, number, number];
  /** Curved helical transit control point */
  ctrlPos: [number, number, number];
  /** Final docked 3D position in the bouquet */
  targetPos: [number, number, number];
  /** Final docked quaternion [x, y, z, w] */
  targetQuat: [number, number, number, number];
  /** Initial spin axis & speed in transit */
  spinAxis: [number, number, number];
  /** Final scale of this micro-molecule */
  scale: number;
  /** Arrival time window in global timeline [0, 1] */
  tLaunch: number;
  tDock: number;
  /** Botanical pigment color (hex) for this docked unit */
  botanicalColor: string;
  emissiveBoost: number;
}

export interface VeilSurfaceReveal {
  stemIndex: number;
  flowerId: FlowerId;
  zone: AnatomicalZone;
  tStart: number;
  tEnd: number;
}

export interface SynthesisPlan {
  mask: number;
  blueprint: BouquetBlueprint;
  steps: SynthesisStep[];
  units: MolecularUnitPlan[];
  totalDurationSeconds: number;
  totalMicroAtoms: number;
  totalMicroBonds: number;
  uniqueMoleculeIds: string[];
  /** Mapping stemIndex + zone -> reveal window */
  revealWindows: VeilSurfaceReveal[];
  /** Deterministic fingerprint verifying reproducibility */
  fingerprint: string;
}
