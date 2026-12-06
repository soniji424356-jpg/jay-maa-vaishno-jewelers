import { useState } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
import type { ShopSettings } from '../types.ts';
import { buildWhatsappEnquiryUrl } from '../lib/whatsapp.ts';
import { RoyalEmblem } from './RoyalLogo.tsx';

interface HeaderProps {
  settings: ShopSettings;
  onNavigateSection: (sectionId: string) => void;
}

export function Header({ settings, onNavigateSection }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const whatsappUrl = buildWhatsappEnquiryUrl(settings);

  const handleLink = (id: string) => {
    setMobileMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#08080A]/90 backdrop-blur-md border-b border-[#D4AF37]/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLink('top');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-md py-1"
        >
          <RoyalEmblem className="w-8 h-8 shrink-0" logoUrl={settings.logoUrl} alt={settings.shopName} />
          <span className="font-display text-lg sm:text-xl font-semibold tracking-wide gold-gradient-text">
            {settings.shopName}
          </span>
        </a>

        {/* Zone 2: 4 Concise Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#C8C0B4]">
          <button
            type="button"
            onClick={() => handleLink('collections')}
            className="hover:text-[#E6C665] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            Collections
          </button>
          <button
            type="button"
            onClick={() => handleLink('catalogue')}
            className="hover:text-[#E6C665] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            Catalogue
          </button>
          <button
            type="button"
            onClick={() => handleLink('showroom-qr')}
            className="hover:text-[#E6C665] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            Showroom QR
          </button>
          <button
            type="button"
            onClick={() => handleLink('craftsmanship')}
            className="hover:text-[#E6C665] transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            Craftsmanship
          </button>
        </nav>

        {/* Zone 3: Single Primary Action (+ mobile menu trigger on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#08080A] gold-gradient-bg transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Inquiry</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-[#D4AF37]/25 text-[#F6F1E7] hover:border-[#D4AF37]/60 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#D4AF37]/15 bg-[#0D0D11] px-4 py-4 space-y-1">
          {[
            { id: 'collections', label: 'Collections' },
            { id: 'catalogue', label: 'Catalogue' },
            { id: 'showroom-qr', label: 'Showroom QR' },
            { id: 'craftsmanship', label: 'Craftsmanship' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLink(item.id)}
              className="w-full text-left px-3 py-3 text-sm font-medium text-[#E5DEC9] hover:text-[#E6C665] hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Inquiry</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
