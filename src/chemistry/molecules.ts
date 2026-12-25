import type { MoleculeSpec } from '../types/chemistry';
import { VERIFIED_CONFORMERS } from './conformerData';
import { computeMolarMassFromCounts, formatFormulaFromCounts } from './elements';
import { buildMoleculeFromConformer } from './moleculeBuilder';

interface RawMoleculeMeta {
  id: string;
  nameFa: string;
  nameEn: string;
  categoryFa: string;
  role: MoleculeSpec['role'];
  roleFa: string;
  targetZone: MoleculeSpec['targetZone'];
  descriptionFa: string;
  botanicalColor: string;
  secondaryColor: string;
  emissiveTint: string;
}

const RAW_MOLECULES: RawMoleculeMeta[] = [
  // --- Foundation Molecules (2) ---
  {
    id: 'beta-d-glucose',
    nameFa: 'بتا-دی-گلوکوپیرانوز (مونومر سلولز)',
    nameEn: 'β-D-Glucopyranose',
    categoryFa: 'مونوساکارید ساختاری (آرایش صندلی ⁴C₁)',
    role: 'structure',
    roleFa: 'واحد سازنده دیواره سلولی و استحکام ساقه‌ها',
    targetZone: 'stem',
    descriptionFa:
      'واحد بنیادی زنجیره‌های پلیمری سلولز (β-1→4-گلوکان) در آرایش صندلی ⁴C₁ که همه گروه‌های هیدروکسیل و هیدروکسی‌متیل آن استوایی بوده و استحکام کششی آوندهای ساقه را شکل می‌دهد.',
    botanicalColor: '#15803d',
    secondaryColor: '#22c55e',
    emissiveTint: '#34d399',
  },
  {
    id: 'chlorophyll-a',
    nameFa: 'کلروفیل a',
    nameEn: 'Chlorophyll a',
    categoryFa: 'کمپلکس کلرین-منیزیم فتوسنتزی',
    role: 'structure',
    roleFa: 'رنگدانه اصلی فتوسنتزی برگ‌ها و کاسبرگ‌ها',
    targetZone: 'leaf',
    descriptionFa:
      'ماکروسیکل کلرینی با حلقه احیاشده دی‌هیدروپیرول، حلقه پنجم سیکلوپنتانونی (E)، یون مرکزی منیزیم (Mg²⁺) و زنجیره آب‌گریز فیتیل (C₂₀) که نور سرخ (۶۶۲ nm) و آبی را جذب کرده و رنگ سبز زمردی برگ‌ها را پدید می‌آورد.',
    botanicalColor: '#10b981',
    secondaryColor: '#059669',
    emissiveTint: '#6ee7b7',
  },

  // --- Narges (Shiraz Narcissus — Narcissus tazetta) ---
  {
    id: 'benzyl-acetate',
    nameFa: 'بنزیل استات',
    nameEn: 'Benzyl Acetate',
    categoryFa: 'استر آروماتیک',
    role: 'aroma',
    roleFa: 'عامل رایحه شیرین و گلبرگ‌های عاجی نرگس',
    targetZone: 'petal',
    descriptionFa:
      'استر بنزنوئیدی کلیدی در نرگس شیراز (Narcissus tazetta) که رایحه شیرین، میوه‌ای و گلی منحصربه‌فرد گلبرگ‌های سفید-عاجی این گونه را می‌سازد.',
    botanicalColor: '#f8f5ec',
    secondaryColor: '#e2e8f0',
    emissiveTint: '#fef9c3',
  },
  {
    id: 'beta-ocimene',
    nameFa: '(E)-بتا-اوسیمن',
    nameEn: '(E)-β-Ocimene',
    categoryFa: 'مونوترپن غیرحلقوی',
    role: 'aroma',
    roleFa: 'ترپن طراوت‌بخش اصلی نرگس شیراز',
    targetZone: 'petal',
    descriptionFa:
      'غالب‌ترین مونوترپن در فضای بالای گل نرگس (Narcissus tazetta) با پیوند دوگانه (3E) که حس طراوت سبز و شفافیت بهاری را در گلبرگ‌ها ایجاد می‌کند.',
    botanicalColor: '#f1f5f9',
    secondaryColor: '#fef3c7',
    emissiveTint: '#e0f2fe',
  },
  {
    id: 'lutein',
    nameFa: '(3R,3′R,6′R)-لوتئین',
    nameEn: 'Lutein',
    categoryFa: 'گزانتوفیل کاروتنوئیدی',
    role: 'pigment',
    roleFa: 'رنگدانه طلایی-کهربایی جام (تاج) نرگس',
    targetZone: 'corona',
    descriptionFa:
      'کاروتنوئید چهل‌کربنه با زنجیره ۹-دوگانه مزدوج all-trans و حلقه‌های β و ε که در جام مرکزی نرگس متمرکز شده و رنگ زرد-طلایی درخشان تاج گل را خلق می‌کند.',
    botanicalColor: '#f59e0b',
    secondaryColor: '#fbbf24',
    emissiveTint: '#fde047',
  },
  {
    id: 'indole',
    nameFa: 'ایندول',
    nameEn: 'Indole',
    categoryFa: 'هتروسیکل آروماتیک نیتروژن‌دار (بنزوپیرول)',
    role: 'accent',
    roleFa: 'عمق رایحه شبانه و بخش مرکزی نرگس',
    targetZone: 'core',
    descriptionFa:
      'هتروسیکل آروماتیک ۱۰-الکترونی کاملاً مسطح (با نیتروژن هیبرید sp²) که در غلظت‌های اندک عمق گرم، مخملی و ماندگار عطر نرگس را در مرکز گل پدید می‌آورد.',
    botanicalColor: '#fbbf24',
    secondaryColor: '#fffbeb',
    emissiveTint: '#fed7aa',
  },

  // --- Gol-e Mohammadi (Kashan Damask Rose — Rosa × damascena) ---
  {
    id: 'cyanidin',
    nameFa: 'سیانیدین',
    nameEn: 'Cyanidin',
    categoryFa: 'آنتوسیانیدین (کاتیون فلاویلیوم)',
    role: 'pigment',
    roleFa: 'رنگدانه اصلی گلبرگ‌های سرخ-صورتی گل محمدی',
    targetZone: 'petal',
    descriptionFa:
      'آنتوسیانیدین کاتیونی (آگلیکون گلیکوزیدهای آنتوسیانینی رز) با حلقه کاتکول که بسته به pH واکوئل سلولی، طیف مخملی صورتی تا ارغوانی گل محمدی کاشان را ایجاد می‌کند.',
    botanicalColor: '#db2777',
    secondaryColor: '#f472b6',
    emissiveTint: '#fb7185',
  },
  {
    id: 'citronellol',
    nameFa: '(3S)-(-)-سیترونلول',
    nameEn: '(3S)-(-)-Citronellol',
    categoryFa: 'مونوترپن الکلی کایرال',
    role: 'aroma',
    roleFa: 'ترکیب غالب اسانس و گلاب گل محمدی',
    targetZone: 'petal',
    descriptionFa:
      'انانتیومر غالب (3S)-(-) الکل مونوترپنی در اسانس گل محمدی (تا ۴۰٪ ترکیب اسانس) که رایحه کلاسیک، لطیف و شیرین گلاب کاشان را رقم می‌زند.',
    botanicalColor: '#ec4899',
    secondaryColor: '#f9a8d4',
    emissiveTint: '#f472b6',
  },
  {
    id: 'geraniol',
    nameFa: 'ژرانیول',
    nameEn: 'Geraniol',
    categoryFa: 'مونوترپن الکلی',
    role: 'aroma',
    roleFa: 'لایه عطر مخملی و گلبرگ‌های داخلی رز',
    targetZone: 'petal',
    descriptionFa:
      'ایزومر هندسی ترانس (2E) الکل مونوترپنی در گلبرگ‌های گل محمدی که نت گلی تازه و شفاف اسانس رز را تکمیل می‌کند.',
    botanicalColor: '#f43f5e',
    secondaryColor: '#fda4af',
    emissiveTint: '#fb7185',
  },
  {
    id: 'beta-damascenone',
    nameFa: '(E)-بتا-داماسنون',
    nameEn: '(E)-β-Damascenone',
    categoryFa: 'آپوکاروتنوئید کتون (رزکتون)',
    role: 'accent',
    roleFa: 'کتون کلیدی با آستانه بویی فوق‌العاده در قلب رز',
    targetZone: 'core',
    descriptionFa:
      'کتون نام‌گرفته از رز دمشقی (Rosa × damascena) با پیکربندی (2E) که با وجود مقدار بسیار ناچیز، به دلیل آستانه تشخیص بسیار پایین بیشترین سهم را در امضای بویایی گل محمدی دارد.',
    botanicalColor: '#be123c',
    secondaryColor: '#fbbf24',
    emissiveTint: '#fda4af',
  },

  // --- Laleh (Persian Tulip — Tulipa gesneriana) ---
  {
    id: 'pelargonidin',
    nameFa: 'پلارگونیدین',
    nameEn: 'Pelargonidin',
    categoryFa: 'آنتوسیانیدین (کاتیون فلاویلیوم)',
    role: 'pigment',
    roleFa: 'رنگدانه سرخ-یاقوتی درخشان گلبرگ‌های لاله',
    targetZone: 'petal',
    descriptionFa:
      'آنتوسیانیدین کاتیونی (آگلیکون رنگدانه‌های آنتوسیانینی لاله) با یک گروه هیدروکسیل روی حلقه B که طیف جذبی را به سوی طول موج‌های کوتاه‌تر (جابه‌جایی هیپسوکرومیک) برده و رنگ سرخ-نارنجی آتشین لاله ایرانی را تولید می‌کند.',
    botanicalColor: '#dc2626',
    secondaryColor: '#f97316',
    emissiveTint: '#fb7185',
  },
  {
    id: 'tulipalin-a',
    nameFa: 'تولیپالین A',
    nameEn: 'Tulipalin A',
    categoryFa: 'آلفا-متیلن-گاما-بوتیرولاکتون',
    role: 'accent',
    roleFa: 'متابولیت دفاعی اختصاصی خانواده لاله',
    targetZone: 'petal',
    descriptionFa:
      'لاکتون حلقوی پنج‌ضلعی منحصربه‌فرد جنس لاله که از تبدیل آنزیمی ۶-تولیپوزید A آزاد شده و نقش متابولیت دفاعی ضدمیکروبی گلبرگ‌ها را بر عهده دارد.',
    botanicalColor: '#ef4444',
    secondaryColor: '#fb923c',
    emissiveTint: '#fca5a5',
  },
  {
    id: 'eucalyptol',
    nameFa: '۱و۸-سینئول (اوکالیپتول)',
    nameEn: '1,8-Cineole (Eucalyptol)',
    categoryFa: 'اتر مونوترپنی دوحلقه‌ای',
    role: 'aroma',
    roleFa: 'ترکیب معطر تازه و طراوت‌بخش جام لاله',
    targetZone: 'petal',
    descriptionFa:
      'اتر حلقوی سه‌بعدی با اسکلت قفسی اگزابی‌سیکلو[2.2.2]اکتان که در پروفایل GC-MS ارقام معطر لاله (Tulipa gesneriana) شناسایی شده و رایحه خنک و گیاهی آن را شکل می‌دهد.',
    botanicalColor: '#f97316',
    secondaryColor: '#ef4444',
    emissiveTint: '#fdba74',
  },
  {
    id: 'quercetin',
    nameFa: 'کوئرستین',
    nameEn: 'Quercetin',
    categoryFa: 'فلاونول (کمک‌رنگدانه)',
    role: 'pigment',
    roleFa: 'تثبیت‌کننده رنگ و طلایی‌بخش قاعده جام لاله',
    targetZone: 'core',
    descriptionFa:
      'فلاونول آنتی‌اکسیدان که از طریق هم‌رنگدانه‌سازی (Co-pigmentation) با پلارگونیدین، رنگ سرخ لاله را پایدار کرده و درخشش طلایی مرکز گل را می‌سازد.',
    botanicalColor: '#eab308',
    secondaryColor: '#f59e0b',
    emissiveTint: '#fde047',
  },

  // --- Za'feran (Persian Saffron Crocus — Crocus sativus) ---
  {
    id: 'delphinidin',
    nameFa: 'دلفینیدین',
    nameEn: 'Delphinidin',
    categoryFa: 'آنتوسیانیدین (کاتیون فلاویلیوم)',
    role: 'pigment',
    roleFa: 'رنگدانه بنفش شاهانه گلبرگ‌های زعفران',
    targetZone: 'petal',
    descriptionFa:
      'آنتوسیانیدین کاتیونی (آگلیکون گلیکوزیدهای گلپوش زعفران) دارای سه گروه هیدروکسیل مجاور روی حلقه B (پیروگالول) که جابه‌جایی باتوکرومیک در جذب نوری ایجاد کرده و رنگ بنفش یاسی گل زعفران را می‌سازد.',
    botanicalColor: '#8b5cf6',
    secondaryColor: '#c4b5fd',
    emissiveTint: '#a78bfa',
  },
  {
    id: 'crocetin',
    nameFa: 'ترانس-کروستین (آگلیکون کروسین)',
    nameEn: 'all-trans-Crocetin',
    categoryFa: 'آپوکاروتنوئید دی‌کربوکسیلیک اسید',
    role: 'pigment',
    roleFa: 'رنگدانه سرخ-زرین کلاله‌های سه‌شاخه زعفران',
    targetZone: 'stigma',
    descriptionFa:
      'آگلیکون دی‌کربوکسیلیک اسیدی مولکول کروسین با ۷ پیوند دوگانه مزدوج all-trans که در کلاله‌های سه‌شاخه زعفران انباشته شده و رنگ سرخ آتشین و قدرت رنگ‌دهی افسانه‌ای آن را ایجاد می‌کند.',
    botanicalColor: '#e11d48',
    secondaryColor: '#f59e0b',
    emissiveTint: '#fb7185',
  },
  {
    id: 'safranal',
    nameFa: 'سافرانال',
    nameEn: 'Safranal',
    categoryFa: 'آپوکاروتنوئید آلدهیدی حلقوی',
    role: 'aroma',
    roleFa: 'مولکول امضای عطر بی‌همتای زعفران قائنات',
    targetZone: 'stigma',
    descriptionFa:
      'آلدهید آپوکاروتنوئیدی فرّار حاصل از هیدرولیز و آب‌زدایی پیکروکروسین که ۶۰ تا ۷۰٪ بخش معطر زعفران را تشکیل داده و رایحه گرم، عسلی و منحصربه‌فرد آن را پدید می‌آورد.',
    botanicalColor: '#f59e0b',
    secondaryColor: '#ef4444',
    emissiveTint: '#fcd34d',
  },
  {
    id: 'isophorone',
    nameFa: 'ایزوفورون',
    nameEn: 'Isophorone',
    categoryFa: 'کتون آپوکاروتنوئیدی حلقوی',
    role: 'aroma',
    roleFa: 'نت فرّار مکمّل رایحه گل زعفران',
    targetZone: 'petal',
    descriptionFa:
      'کتون سیکلوهگزنونی مشتق از مسیر اکسایش کاروتنوئیدها در زعفران (Crocus sativus) که در کنار سافرانال، گرما و عمق چوبی-گلی رایحه آن را کامل می‌کند.',
    botanicalColor: '#a78bfa',
    secondaryColor: '#ddd6fe',
    emissiveTint: '#c4b5fd',
  },

  // --- Sonbol (Persian Hyacinth — Hyacinthus orientalis) ---
  {
    id: 'petunidin',
    nameFa: 'پتونیدین',
    nameEn: 'Petunidin',
    categoryFa: 'آنتوسیانیدین متوکسیله (کاتیون فلاویلیوم)',
    role: 'pigment',
    roleFa: 'رنگدانه آبی-نیلی خوشه سنبل ایرانی',
    targetZone: 'floret',
    descriptionFa:
      'آنتوسیانیدین کاتیونی دارای یک گروه متوکسی (–OCH₃) و دو گروه هیدروکسیل روی حلقه B که به‌صورت گلیکوزیدهای آسیله‌شده با طیف‌سنجی NMR از گل‌های آبی سنبل (Hyacinthus orientalis) جداسازی شده است.',
    botanicalColor: '#2563eb',
    secondaryColor: '#60a5fa',
    emissiveTint: '#93c5fd',
  },
  {
    id: 'phenylacetaldehyde',
    nameFa: 'فنیل‌استالدهید',
    nameEn: '2-Phenylacetaldehyde',
    categoryFa: 'آلدهید آروماتیک',
    role: 'aroma',
    roleFa: 'مولکول شاخص عطر بهاری و سبز سنبل',
    targetZone: 'floret',
    descriptionFa:
      'آلدهید کلیدی در خوشه‌های سنبل ایرانی که مستقیماً مسئول نت سبز، شیرین، شبنمی و بسیار نافذ عطر سنبل در آغاز بهار است.',
    botanicalColor: '#3b82f6',
    secondaryColor: '#93c5fd',
    emissiveTint: '#60a5fa',
  },
  {
    id: 'cinnamyl-alcohol',
    nameFa: '(E)-سینامیل الکل',
    nameEn: '(E)-Cinnamyl Alcohol',
    categoryFa: 'الکل فنیل‌پروپانوئیدی',
    role: 'aroma',
    roleFa: 'نت شیرین و ادویه‌ای-گلی سنبل ایرانی',
    targetZone: 'floret',
    descriptionFa:
      'ترکیب فنیل‌پروپانوئیدی با پیکربندی ترانس (2E) در غدد عطرپراکن گلبرگ‌های سنبل که لایه شیرین، گرم و ماندگار رایحه را می‌سازد.',
    botanicalColor: '#6366f1',
    secondaryColor: '#a5b4fc',
    emissiveTint: '#818cf8',
  },
  {
    id: 'alpha-pinene',
    nameFa: '(1R,5R)-(+)-آلفا-پینن',
    nameEn: '(1R,5R)-(+)-α-Pinene',
    categoryFa: 'مونوترپن دوحلقه‌ای کایرال',
    role: 'accent',
    roleFa: 'نت آغازین خنک و ساختار بالای خوشه سنبل',
    targetZone: 'core',
    descriptionFa:
      'مونوترپن دوحلقه‌ای پل‌دار با اسکلت بی‌سیکلو[3.1.1]هپت-۲-ان و پیکربندی (1R,5R) که در پروفایل فرّار سنبل حس تازگی و خنکای بهاری می‌بخشد.',
    botanicalColor: '#38bdf8',
    secondaryColor: '#bae6fd',
    emissiveTint: '#7dd3fc',
  },

  // --- Yasaman (Persian Jasmine — Jasminum officinale) ---
  {
    id: 'cis-jasmone',
    nameFa: 'سیس-جاسمون',
    nameEn: 'cis-Jasmone',
    categoryFa: 'کتون سیکلوپنتنونی',
    role: 'aroma',
    roleFa: 'مولکول شاخص عطر مدهوش‌کننده یاسمن',
    targetZone: 'petal',
    descriptionFa:
      'کتون حلقوی با زنجیره جانبی سیس-پنتنیل (2Z) که رایحه گرم، منتشرشونده و ماندگار ستاره‌های سپید یاسمن (Jasminum officinale) را می‌آفریند.',
    botanicalColor: '#fefce8',
    secondaryColor: '#d9f99d',
    emissiveTint: '#fef08a',
  },
  {
    id: 'methyl-jasmonate',
    nameFa: '(-)-متیل جاسمونات',
    nameEn: '(-)-Methyl Jasmonate',
    categoryFa: 'استر جاسموناتی (هورمون گیاهی)',
    role: 'accent',
    roleFa: 'هورمون پیام‌رسان گیاهی و قلب طلایی یاسمن',
    targetZone: 'core',
    descriptionFa:
      'انانتیومر طبیعی (1R,2R) با زنجیره جانبی (2Z)-پنتنیل؛ همزمان هورمون فرّار پیام‌رسانی گیاهی و سازنده ظرافت درخشان عطر یاسمن ایرانی.',
    botanicalColor: '#fde047',
    secondaryColor: '#a7f3d0',
    emissiveTint: '#fef08a',
  },
  {
    id: 'benzyl-benzoate',
    nameFa: 'بنزیل بنزوات',
    nameEn: 'Benzyl Benzoate',
    categoryFa: 'استر دی‌آروماتیک',
    role: 'aroma',
    roleFa: 'تثبیت‌کننده طبیعی رایحه شبانه یاسمن',
    targetZone: 'petal',
    descriptionFa:
      'استر دوحلقه‌ای سنگین‌تر در عصاره یاس که سرعت تبخیر ترپن‌های سبک را تنظیم کرده و پایداری عطر گلبرگ‌های مرواریدی را افزایش می‌دهد.',
    botanicalColor: '#ecfdf5',
    secondaryColor: '#fef9c3',
    emissiveTint: '#a7f3d0',
  },
  {
    id: 'linalool',
    nameFa: '(3S)-(+)-لینالول',
    nameEn: '(3S)-(+)-Linalool',
    categoryFa: 'مونوترپن الکلی کایرال',
    role: 'aroma',
    roleFa: 'لطافت شکوفه‌های ستاره‌ای یاسمن',
    targetZone: 'petal',
    descriptionFa:
      'انانتیومر غالب (3S)-(+) الکل مونوترپنی کایرال در گل‌های شکفته یاسمن (Jasminum officinale) که توازن میان شیرینی گلی و خنکای باغ‌های بهاری را برقرار می‌کند.',
    botanicalColor: '#f0fdf4',
    secondaryColor: '#bbf7d0',
    emissiveTint: '#d1fae5',
  },
];

export const MOLECULES_LIST: MoleculeSpec[] = RAW_MOLECULES.map((def) => {
  const conformer = VERIFIED_CONFORMERS[def.id];
  if (!conformer) {
    throw new Error(`Missing verified 3D conformer data for molecule "${def.id}"`);
  }
  const geom = buildMoleculeFromConformer(conformer);
  const molarMass = computeMolarMassFromCounts(geom.counts);
  const formula = formatFormulaFromCounts(geom.counts, geom.netCharge);
  return {
    id: def.id,
    nameFa: def.nameFa,
    nameEn: def.nameEn,
    iupac: conformer.iupac,
    pubchemCid: conformer.pubchemCid,
    pdbId: conformer.pdbId,
    casNumber: conformer.casNumber,
    inchiKey: conformer.inchiKey,
    smiles: conformer.smiles,
    source3d: conformer.source3d,
    formula,
    formulaCounts: geom.counts,
    charge: geom.netCharge !== 0 ? geom.netCharge : undefined,
    molarMass,
    categoryFa: def.categoryFa,
    role: def.role,
    roleFa: def.roleFa,
    targetZone: def.targetZone,
    descriptionFa: def.descriptionFa,
    botanicalColor: def.botanicalColor,
    secondaryColor: def.secondaryColor,
    emissiveTint: def.emissiveTint,
    atoms: geom.atoms,
    bonds: geom.bonds,
    microAtoms: geom.microAtoms,
    microBonds: geom.microBonds,
    radius: geom.radius,
  };
});

export const MOLECULES_BY_ID: Record<string, MoleculeSpec> = Object.fromEntries(
  MOLECULES_LIST.map((m) => [m.id, m]),
);

export const FOUNDATION_MOLECULE_IDS = ['beta-d-glucose', 'chlorophyll-a'] as const;
