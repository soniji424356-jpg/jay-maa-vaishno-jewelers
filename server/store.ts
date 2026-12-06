import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Category, DailyRates, Product, ShopSettings } from '../src/types.ts';
import { initCloudStoreIfConfigured, queueCloudStoreSync } from './cloudSync.ts';

export interface AdminAuthRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface StoreData {
  categories: Category[];
  products: Product[];
  settings: ShopSettings;
  adminAuth: AdminAuthRecord | null;
}

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.resolve(os.tmpdir(), 'jmv-jewelers-data');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export const DATA_DIR = resolveWritableDataDir();
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');

const SEED_TIMESTAMP = '2026-11-01T10:00:00.000Z';

const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-gold',
    name: 'Gold Jewellery',
    slug: 'gold-jewellery',
    description: 'BIS 916 hallmarked heritage gold creations crafted for bridal trousseaus and heirloom gifting.',
    coverImage: '/src/assets/images/jewel_gold_necklace_1795632935135.jpg',
    displayOrder: 1,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-silver',
    name: 'Silver Jewellery',
    slug: 'silver-jewellery',
    description: 'Fine 925 sterling and traditional silver ornaments with timeless hand-engraved detail.',
    coverImage: '/src/assets/images/jewel_silver_payal_1795632935324.jpg',
    displayOrder: 2,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-diamond',
    name: 'Diamond Jewellery',
    slug: 'diamond-jewellery',
    description: 'Certified natural diamonds set in precision 18K gold mountings with radiant brilliance.',
    coverImage: '/src/assets/images/jewel_diamond_ring_1795632935018.jpg',
    displayOrder: 3,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-artificial',
    name: 'Artificial Jewellery',
    slug: 'artificial-jewellery',
    description: 'High-craft kundan, meenakari, and festive fashion sets designed for grand celebrations.',
    coverImage: '/src/assets/images/jewel_artificial_kundan_1795632936847.jpg',
    displayOrder: 4,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-payal',
    name: 'Payal',
    slug: 'payal',
    description: 'Traditional bridal and daily-wear silver anklets adorned with melodious ghungroo bells.',
    coverImage: '/src/assets/images/jewel_silver_payal_1795632935324.jpg',
    displayOrder: 5,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-rings',
    name: 'Rings',
    slug: 'rings',
    description: 'Solitaire engagement bands, royal cocktail rings, and sculpted 22K gold signets.',
    coverImage: '/src/assets/images/jewel_diamond_ring_1795632935018.jpg',
    displayOrder: 6,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-necklaces',
    name: 'Necklaces',
    slug: 'necklaces',
    description: 'Regal temple haars, kundan chokers, and delicate layered necklaces for milestone moments.',
    coverImage: '/src/assets/images/hero_royal_bridal_gold_1795632934442.jpg',
    displayOrder: 7,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-earrings',
    name: 'Earrings',
    slug: 'earrings',
    description: 'Hand-carved jhumkas, pearl-drop chandbalis, and solitaire diamond studs.',
    coverImage: '/src/assets/images/jewel_gold_earrings_1795632936331.jpg',
    displayOrder: 8,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-bangles',
    name: 'Bangles',
    slug: 'bangles',
    description: 'Royal bridal kadas, filigree patlas, and heirloom gold bangles crafted with precision.',
    coverImage: '/src/assets/images/jewel_gold_bangles_1795632935232.jpg',
    displayOrder: 9,
    createdAt: SEED_TIMESTAMP,
  },
  {
    id: 'cat-mangalsutra',
    name: 'Mangalsutra',
    slug: 'mangalsutra',
    description: 'Sacred black-bead mangalsutras pairing traditional gold artistry with modern pendants.',
    coverImage: '/src/assets/images/jewel_mangalsutra_1795632936932.jpg',
    displayOrder: 10,
    createdAt: SEED_TIMESTAMP,
  },
];

const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'prod-01',
    designCode: 'JMV-NCK-101',
    name: 'Maharani Kundan Bridal Haar Set',
    categoryId: 'cat-necklaces',
    purity: '22K Hallmarked (916)',
    weight: '84.50 g',
    description: 'Royal double-tier bridal choker and rani haar handcrafted with uncut polki kundan, emerald beads, and matching chandbali earrings.',
    imageUrl: '/src/assets/images/hero_royal_bridal_gold_1795632934442.jpg',
    isFeatured: true,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-02',
    designCode: 'JMV-GLD-102',
    name: 'Devika Temple Filigree Collar',
    categoryId: 'cat-gold',
    purity: '22K Hallmarked (916)',
    weight: '62.20 g',
    description: 'Hand-embossed temple gold necklace showcasing Lakshmi and peacock motifs framed with delicate gold granulation and ruby accents.',
    imageUrl: '/src/assets/images/jewel_gold_necklace_1795632935135.jpg',
    isFeatured: true,
    isLatest: false,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-03',
    designCode: 'JMV-DMD-201',
    name: 'Noor Solitaire Pavé Engagement Ring',
    categoryId: 'cat-diamond',
    purity: '18K Gold · VVS-EF Natural Diamond',
    weight: '4.85 g',
    description: 'Six-prong brilliant-cut center solitaire diamond elevated on a micro-pavé 18K yellow gold band with certified GIA clarity.',
    imageUrl: '/src/assets/images/jewel_diamond_ring_1795632935018.jpg',
    isFeatured: true,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-04',
    designCode: 'JMV-PYL-301',
    name: 'Rajwadi Ghungroo Bridal Payal',
    categoryId: 'cat-payal',
    purity: '925 Sterling Silver',
    weight: '118.40 g',
    description: 'Artisan-carved floral link silver anklets finished with clustered miniature ghungroo bells and secure box clasp.',
    imageUrl: '/src/assets/images/jewel_silver_payal_1795632935324.jpg',
    isFeatured: true,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-05',
    designCode: 'JMV-BNG-401',
    name: 'Surya Carved Floral Bridal Kada Pair',
    categoryId: 'cat-bangles',
    purity: '22K Hallmarked (916)',
    weight: '56.80 g',
    description: 'Pair of heavy openable bridal kadas featuring deep botanical carving, beaded rims, and ruby-center floral medallions.',
    imageUrl: '/src/assets/images/jewel_gold_bangles_1795632935232.jpg',
    isFeatured: true,
    isLatest: false,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-06',
    designCode: 'JMV-MGS-501',
    name: 'Saubhagya Filigree Diamond Mangalsutra',
    categoryId: 'cat-mangalsutra',
    purity: '22K Gold · Natural Diamond Accents',
    weight: '28.60 g',
    description: 'Double-strand black-bead chain joined by diamond-paved gold cylinders and a traditional circular mandala pendant.',
    imageUrl: '/src/assets/images/jewel_mangalsutra_1795632936932.jpg',
    isFeatured: true,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-07',
    designCode: 'JMV-EAR-601',
    name: 'Nizam Pearl-Drop Royal Jhumkas',
    categoryId: 'cat-earrings',
    purity: '22K Hallmarked (916)',
    weight: '24.30 g',
    description: 'Traditional bell-dome jhumkas accented with hand-strung freshwater pearl fringes and delicate crescent filigree drops.',
    imageUrl: '/src/assets/images/jewel_gold_earrings_1795632936331.jpg',
    isFeatured: false,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-08',
    designCode: 'JMV-ART-701',
    name: 'Udaipur Meenakari Peacock Festive Set',
    categoryId: 'cat-artificial',
    purity: '24K Micron Gold Plated Brass · Kundan',
    weight: '96.00 g',
    description: 'Vibrant emerald and crimson hand-enamelled meenakari necklace with twin peacock motifs and matching statement earrings.',
    imageUrl: '/src/assets/images/jewel_artificial_kundan_1795632936847.jpg',
    isFeatured: false,
    isLatest: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-09',
    designCode: 'JMV-RNG-801',
    name: 'Zoya Eternity Band Ring',
    categoryId: 'cat-rings',
    purity: '18K Yellow Gold · Certified Diamonds',
    weight: '3.90 g',
    description: 'Graceful solitaire-inspired daily and occasion ring crafted in warm 18K gold for effortless elegance.',
    imageUrl: '/src/assets/images/jewel_diamond_ring_1795632935018.jpg',
    isFeatured: false,
    isLatest: false,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: 'prod-10',
    designCode: 'JMV-SLV-901',
    name: 'Chandni Engraved Heritage Anklet Pair',
    categoryId: 'cat-silver',
    purity: '925 Pure Sterling Silver',
    weight: '78.00 g',
    description: 'Pure 925 silver traditional anklet pair crafted with matte-finish floral links and balanced everyday comfort.',
    imageUrl: '/src/assets/images/jewel_silver_payal_1795632935324.jpg',
    isFeatured: false,
    isLatest: false,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

const DEFAULT_RATES: DailyRates = {
  enabled: true,
  gold24k: '₹78,500 / 10g',
  silver100: '₹94,000 / kg',
  updatedAt: SEED_TIMESTAMP,
};

const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'JAY MAA VAISHNO JEWELER’S',
  tagline: 'Royal Heritage & Certified Purity',
  whatsappNumber: '919800000000',
  phoneDisplay: '+91 98000 00000',
  email: 'contact@jaymaavaishnojewelers.com',
  address: 'Royal Sarafa Bazaar, Main Market Road',
  city: 'India',
  hours: '10:30 AM – 8:30 PM (Open All Festive Days)',
  whatsappGreeting: 'Namaste JAY MAA VAISHNO JEWELER’S, I would like to enquire about this jewellery design:',
  qrBaseUrl: '',
  googleVerificationCode: '',
  logoUrl: '',
  dailyRates: DEFAULT_RATES,
};

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function seedInitialUploads(): void {
  const seedUploadsDir = path.resolve(process.cwd(), 'server', 'seed-uploads');
  if (!fs.existsSync(seedUploadsDir)) return;
  try {
    const files = fs.readdirSync(seedUploadsDir);
    for (const file of files) {
      if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(file)) continue;
      const src = path.resolve(seedUploadsDir, file);
      const dest = path.resolve(UPLOADS_DIR, file);
      if (!fs.existsSync(dest) && fs.statSync(src).isFile()) {
        fs.copyFileSync(src, dest);
      }
    }
  } catch {
    // Ignore optional seed uploads errors
  }
}

function loadSeededStore(): StoreData {
  seedInitialUploads();
  const seedStoreFile = path.resolve(process.cwd(), 'server', 'seed-store.json');
  if (fs.existsSync(seedStoreFile)) {
    try {
      const rawSeed = fs.readFileSync(seedStoreFile, 'utf8');
      const parsedSeed = JSON.parse(rawSeed) as Partial<StoreData>;
      const savedRates = parsedSeed.settings?.dailyRates as Partial<DailyRates & { silver1kg?: string }> | undefined;
      return {
        categories: Array.isArray(parsedSeed.categories) && parsedSeed.categories.length > 0
          ? parsedSeed.categories
          : DEFAULT_CATEGORIES,
        products: Array.isArray(parsedSeed.products)
          ? parsedSeed.products
          : DEFAULT_PRODUCTS,
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsedSeed.settings || {}),
          dailyRates: {
            enabled: savedRates?.enabled ?? DEFAULT_RATES.enabled,
            gold24k: savedRates?.gold24k ?? DEFAULT_RATES.gold24k,
            silver100: savedRates?.silver100 ?? savedRates?.silver1kg ?? DEFAULT_RATES.silver100,
            updatedAt: savedRates?.updatedAt ?? DEFAULT_RATES.updatedAt,
          },
        },
        adminAuth: null,
      };
    } catch {
      // Fallback to built-in defaults
    }
  }

  return {
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    settings: DEFAULT_SETTINGS,
    adminAuth: null,
  };
}

export function readStore(): StoreData {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const initial = loadSeededStore();
    writeStore(initial);
    return initial;
  }

  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Partial<StoreData>;
  const savedRates = parsed.settings?.dailyRates as Partial<DailyRates & { silver1kg?: string }> | undefined;
  const mergedSettings: ShopSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings || {}),
    dailyRates: {
      enabled: savedRates?.enabled ?? DEFAULT_RATES.enabled,
      gold24k: savedRates?.gold24k ?? DEFAULT_RATES.gold24k,
      silver100: savedRates?.silver100 ?? savedRates?.silver1kg ?? DEFAULT_RATES.silver100,
      updatedAt: savedRates?.updatedAt ?? DEFAULT_RATES.updatedAt,
    },
  };
  return {
    categories: Array.isArray(parsed.categories) ? parsed.categories : DEFAULT_CATEGORIES,
    products: Array.isArray(parsed.products) ? parsed.products : DEFAULT_PRODUCTS,
    settings: mergedSettings,
    adminAuth: parsed.adminAuth ?? null,
  };
}

let pendingCloudSync: Promise<void> = Promise.resolve();

export async function initializeStore(): Promise<void> {
  ensureDirs();
  await initCloudStoreIfConfigured(STORE_FILE, UPLOADS_DIR);
  readStore();
}

export async function flushCloudSync(): Promise<void> {
  await pendingCloudSync;
}

export function writeStore(data: StoreData): void {
  ensureDirs();
  const jsonText = JSON.stringify(data, null, 2);
  const tmpFile = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpFile, jsonText, 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
  pendingCloudSync = queueCloudStoreSync(jsonText);
}

export function hashPassword(password: string): AdminAuthRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return {
    salt,
    hash: derived,
    updatedAt: new Date().toISOString(),
  };
}

export function verifyPasswordAgainstRecord(password: string, record: AdminAuthRecord): boolean {
  const expected = Buffer.from(record.hash, 'hex');
  const actual = crypto.scryptSync(password, record.salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isValidSafeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/images/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'category';
}
