export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverImage: string;
  displayOrder: number;
  createdAt: string;
}

export interface Product {
  id: string;
  designCode: string;
  name: string;
  categoryId: string;
  purity: string;
  weight: string;
  description: string;
  imageUrl: string;
  isFeatured: boolean;
  isLatest: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyRates {
  enabled: boolean;
  gold24k: string;
  silver100: string;
  updatedAt: string;
}

export interface ShopSettings {
  shopName: string;
  tagline: string;
  whatsappNumber: string;
  phoneDisplay: string;
  email: string;
  address: string;
  city: string;
  hours: string;
  whatsappGreeting: string;
  qrBaseUrl: string;
  googleVerificationCode?: string;
  logoUrl?: string;
  dailyRates: DailyRates;
}

export interface CatalogueResponse {
  categories: Category[];
  products: Product[];
  settings: ShopSettings;
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  usingEnvPasscode: boolean;
}

export interface BackupPayload {
  version: string;
  exportedAt: string;
  categories: Category[];
  products: Product[];
  settings: ShopSettings;
}
