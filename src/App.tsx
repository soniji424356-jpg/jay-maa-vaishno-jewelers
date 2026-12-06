import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import type { CatalogueResponse, Category, Product, ShopSettings } from './types.ts';
import { buildWhatsappEnquiryUrl } from './lib/whatsapp.ts';
import { Header } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { CategoryShowcase } from './components/CategoryShowcase.tsx';
import { CatalogueSection, type CatalogueViewFilter } from './components/CatalogueSection.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { ShowroomQrSection } from './components/ShowroomQrSection.tsx';
import { CraftsmanshipSection } from './components/CraftsmanshipSection.tsx';
import { Footer } from './components/Footer.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { DailyRatesStrip } from './components/DailyRatesStrip.tsx';

const FALLBACK_SETTINGS: ShopSettings = {
  shopName: 'JAY MAA VAISHNO JEWELER’S',
  tagline: 'Royal Heritage & Certified Purity',
  whatsappNumber: '919800000000',
  phoneDisplay: '+91 98000 00000',
  email: 'contact@jaymaavaishnojewelers.com',
  address: 'Royal Sarafa Bazaar, Main Market Road',
  city: 'India',
  hours: '10:30 AM – 8:30 PM',
  whatsappGreeting: 'Namaste JAY MAA VAISHNO JEWELER’S, I would like to enquire about this jewellery design:',
  qrBaseUrl: '',
  logoUrl: '',
  dailyRates: {
    enabled: true,
    gold24k: '₹78,500 / 10g',
    silver100: '₹94,000 / kg',
    updatedAt: '2026-11-01T10:00:00.000Z',
  },
};

export default function App() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Navigation & filter state
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname === '/admin' || window.location.hash === '#admin';
  });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewFilter, setViewFilter] = useState<CatalogueViewFilter>('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const loadCatalogue = useCallback(async () => {
    try {
      setLoadError('');
      const res = await fetch('/api/catalogue');
      if (!res.ok) {
        throw new Error('Failed to load showroom catalogue');
      }
      const data = (await res.json()) as CatalogueResponse;
      setCategories(data.categories || []);
      setProducts(data.products || []);
      if (data.settings) {
        setSettings(data.settings);
      }
    } catch {
      setLoadError('Unable to load the showroom catalogue. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  // Open specific design directly if ?design=CODE is present in shared WhatsApp link
  useEffect(() => {
    if (products.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('design');
    if (code) {
      const found = products.find(
        (p) => p.designCode.toLowerCase() === code.trim().toLowerCase()
      );
      if (found) {
        setActiveProduct(found);
      }
    }
  }, [products]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setViewFilter('all');
    scrollToSection('catalogue');
  };

  const handleOpenProduct = (product: Product) => {
    setActiveProduct(product);
    const url = new URL(window.location.href);
    url.searchParams.set('design', product.designCode);
    window.history.replaceState({}, '', url.toString());
  };

  const handleCloseProduct = () => {
    setActiveProduct(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('design');
    window.history.replaceState({}, '', url.toString());
  };

  const handleOpenAdmin = () => {
    setIsAdminRoute(true);
    window.history.replaceState({}, '', '#admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = () => {
    setIsAdminRoute(false);
    if (window.location.pathname === '/admin') {
      window.history.replaceState({}, '', '/');
    } else {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  if (isAdminRoute) {
    return (
      <AdminDashboard
        categories={categories}
        products={products}
        settings={settings}
        onRefreshCatalogue={loadCatalogue}
        onExitAdmin={handleExitAdmin}
        onJumpToQr={() => {
          handleExitAdmin();
          window.setTimeout(() => scrollToSection('showroom-qr'), 120);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#08080A] text-[#F6F1E7]">
      <Header settings={settings} onNavigateSection={scrollToSection} />
      <DailyRatesStrip rates={settings.dailyRates} />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center space-y-4">
            <p className="font-display text-3xl gold-gradient-text">
              {FALLBACK_SETTINGS.shopName}
            </p>
            <p className="text-sm text-[#A8A092]">Preparing royal showroom catalogue...</p>
          </div>
        ) : loadError ? (
          <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-4">
            <p className="font-display text-2xl text-[#F6F1E7]">{loadError}</p>
            <button
              type="button"
              onClick={loadCatalogue}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <HeroSection
              settings={settings}
              totalDesigns={products.length}
              totalCategories={categories.length}
              onExploreCatalogue={() => scrollToSection('catalogue')}
            />

            <CatalogueSection
              categories={categories}
              products={products}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              viewFilter={viewFilter}
              onViewFilterChange={setViewFilter}
              onOpenProduct={handleOpenProduct}
            />

            <CategoryShowcase
              categories={categories}
              products={products}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={handleSelectCategory}
            />

            <ShowroomQrSection settings={settings} />

            <CraftsmanshipSection settings={settings} />
          </>
        )}
      </main>

      <Footer
        settings={settings}
        categories={categories}
        onSelectCategory={handleSelectCategory}
        onOpenAdmin={handleOpenAdmin}
      />

      <ProductDetailModal
        product={activeProduct}
        categories={categories}
        settings={settings}
        onClose={handleCloseProduct}
      />

      {/* Compact WhatsApp Floating Action Button on Mobile/Desktop */}
      <a
        href={buildWhatsappEnquiryUrl(settings)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact showroom on WhatsApp"
        className="fixed bottom-5 right-5 z-30 w-13 h-13 rounded-full gold-gradient-bg text-[#08080A] shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 sm:hidden"
      >
        <MessageCircle className="w-6 h-6" />
      </a>
      <OfflineIndicator />
    </div>
  );
}
