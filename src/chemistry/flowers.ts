import type { FlowerId, FlowerSpecies } from '../types/chemistry';

export const FLOWERS: FlowerSpecies[] = [
  {
    id: 'narges',
    bit: 1,
    nameFa: 'نرگس شیراز',
    nameEn: 'Shiraz Narcissus',
    scientificName: 'Narcissus tazetta',
    familyFa: 'نرگسیان (Amaryllidaceae)',
    originFa: 'شیراز، کازرون و بهبهان',
    taglineFa: 'گلبرگ‌های عاجی شش‌پر با تاج زرین لوتئینی و عطر بنزیل‌استات',
    primaryColor: '#f8f5ec',
    secondaryColor: '#fef3c7',
    accentColor: '#f59e0b',
    stemColor: '#15803d',
    headRadius: 0.64,
    tierWeight: 0.72,
    moleculeIds: ['benzyl-acetate', 'beta-ocimene', 'lutein', 'indole'],
  },
  {
    id: 'mohammadi',
    bit: 2,
    nameFa: 'گل محمدی',
    nameEn: 'Kashan Damask Rose',
    scientificName: 'Rosa × damascena',
    familyFa: 'گل‌سرخیان (Rosaceae)',
    originFa: 'کاشان، قمصر و نیاسر',
    taglineFa: 'مارپیچ فیبوناچی گلبرگ‌های سیانیدینی با اسانس سیترونلول و بتا-داماسنون',
    primaryColor: '#db2777',
    secondaryColor: '#f472b6',
    accentColor: '#be123c',
    stemColor: '#166534',
    headRadius: 0.72,
    tierWeight: 0.62,
    moleculeIds: ['cyanidin', 'citronellol', 'geraniol', 'beta-damascenone'],
  },
  {
    id: 'laleh',
    bit: 4,
    nameFa: 'لاله ایرانی',
    nameEn: 'Persian Tulip',
    scientificName: 'Tulipa gesneriana',
    familyFa: 'سوسنیان (Liliaceae)',
    originFa: 'فلات ایران و دامنه‌های البرز',
    taglineFa: 'جام یاقوتی پلارگونیدینی با لاکتون اختصاصی تولیپالین A و کوئرستین',
    primaryColor: '#dc2626',
    secondaryColor: '#f97316',
    accentColor: '#eab308',
    stemColor: '#15803d',
    headRadius: 0.58,
    tierWeight: 0.78,
    moleculeIds: ['pelargonidin', 'tulipalin-a', 'eucalyptol', 'quercetin'],
  },
  {
    id: 'zaferan',
    bit: 8,
    nameFa: 'گل زعفران',
    nameEn: 'Persian Saffron Crocus',
    scientificName: 'Crocus sativus',
    familyFa: 'زنبقیان (Iridaceae)',
    originFa: 'قائنات، گناباد و تربت‌حیدریه',
    taglineFa: 'جام بنفش دلفینیدینی با کلاله‌های سرخ کروستینی و رایحه سافرانال',
    primaryColor: '#8b5cf6',
    secondaryColor: '#c4b5fd',
    accentColor: '#e11d48',
    stemColor: '#059669',
    headRadius: 0.56,
    tierWeight: 0.42,
    moleculeIds: ['delphinidin', 'crocetin', 'safranal', 'isophorone'],
  },
  {
    id: 'sonbol',
    bit: 16,
    nameFa: 'سنبل ایرانی',
    nameEn: 'Persian Hyacinth',
    scientificName: 'Hyacinthus orientalis',
    familyFa: 'مارچوبگان (Asparagaceae)',
    originFa: 'زاگرس غربی و آیین نوروز',
    taglineFa: 'خوشه عمودی ستارک‌های آبی پتونیدینی با عطر فنیل‌استالدهید و آلفا-پینن',
    primaryColor: '#2563eb',
    secondaryColor: '#60a5fa',
    accentColor: '#38bdf8',
    stemColor: '#047857',
    headRadius: 0.62,
    tierWeight: 0.96,
    moleculeIds: ['petunidin', 'phenylacetaldehyde', 'cinnamyl-alcohol', 'alpha-pinene'],
  },
  {
    id: 'yasaman',
    bit: 32,
    nameFa: 'یاسمن ایرانی',
    nameEn: 'Persian Jasmine',
    scientificName: 'Jasminum officinale',
    familyFa: 'زیتونیان (Oleaceae)',
    originFa: 'باغ‌های ایرانی شیراز و اصفهان',
    taglineFa: 'شاخه‌های ستاره‌ای مرواریدی با سیس-جاسمون و هورمون متیل‌جاسمونات',
    primaryColor: '#fefce8',
    secondaryColor: '#a7f3d0',
    accentColor: '#fde047',
    stemColor: '#10b981',
    headRadius: 0.64,
    tierWeight: 0.52,
    moleculeIds: ['cis-jasmone', 'methyl-jasmonate', 'benzyl-benzoate', 'linalool'],
  },
];

export const FLOWERS_BY_ID: Record<FlowerId, FlowerSpecies> = Object.fromEntries(
  FLOWERS.map((f) => [f.id, f]),
) as Record<FlowerId, FlowerSpecies>;

export const ALL_FLOWER_IDS: FlowerId[] = FLOWERS.map((f) => f.id);

export function flowerIdsToMask(ids: FlowerId[]): number {
  let mask = 0;
  for (const id of ids) {
    mask |= FLOWERS_BY_ID[id].bit;
  }
  return mask;
}

export function maskToFlowerIds(mask: number): FlowerId[] {
  const clamped = mask & 0x3f;
  return FLOWERS.filter((f) => (clamped & f.bit) !== 0).map((f) => f.id);
}

export interface BouquetPreset {
  id: string;
  labelFa: string;
  mask: number;
}

export const CURATED_PRESETS: BouquetPreset[] = [
  { id: 'grand-6', labelFa: 'کلکسیون کامل ۶ گونه ایران', mask: 0b111111 },
  { id: 'shiraz-spring', labelFa: 'بهار شیراز (نرگس، محمدی، یاسمن)', mask: 1 | 2 | 32 },
  { id: 'nowruz', labelFa: 'آکورد نوروز (نرگس، لاله، سنبل)', mask: 1 | 4 | 16 },
  { id: 'royal-pigments', labelFa: 'آنتوسیانیدین‌ها (محمدی، زعفران، سنبل)', mask: 2 | 8 | 16 },
  { id: 'khorasan-kashan', labelFa: 'عطر کاشان و قائنات (محمدی، زعفران)', mask: 2 | 8 },
];
