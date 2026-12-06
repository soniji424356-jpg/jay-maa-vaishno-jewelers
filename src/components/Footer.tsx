import { Lock, MessageCircle } from 'lucide-react';
import type { Category, ShopSettings } from '../types.ts';
import { buildWhatsappEnquiryUrl } from '../lib/whatsapp.ts';
import { RoyalEmblem } from './RoyalLogo.tsx';

interface FooterProps {
  settings: ShopSettings;
  categories: Category[];
  onSelectCategory: (categoryId: string) => void;
  onOpenAdmin: () => void;
}

export function Footer({ settings, categories, onSelectCategory, onOpenAdmin }: FooterProps) {
  const whatsappUrl = buildWhatsappEnquiryUrl(settings);

  return (
    <footer className="bg-[#060608] text-[#B5AEA2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <RoyalEmblem className="w-8 h-8 shrink-0" logoUrl={settings.logoUrl} alt={settings.shopName} />
              <span className="font-display text-xl font-semibold tracking-wide gold-gradient-text">
                {settings.shopName}
              </span>
            </div>
            <p className="text-sm text-[#9B9488] max-w-sm leading-relaxed">
              {settings.tagline}. Browse our certified Gold, Silver, Diamond, Payal, and Bridal
              jewellery showcase anytime on your phone.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#E6C665] hover:underline"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Showroom Concierge</span>
            </a>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F6F1E7] mb-4">
              Jewellery Departments
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {categories.slice(0, 10).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="text-left text-[#A8A092] hover:text-[#E6C665] transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F6F1E7] mb-4">
              Showroom Details
            </h3>
            <p className="text-[#D6CFC2]">{settings.address}</p>
            {settings.city && <p className="text-[#9B9488]">{settings.city}</p>}
            <p className="text-[#9B9488] pt-1">{settings.hours}</p>
            <p className="font-mono tabular-nums text-[#E6C665] pt-1">{settings.phoneDisplay}</p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7E786D]">
          <p>
            &copy; {new Date().getFullYear()} {settings.shopName}. All rights reserved.
          </p>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 text-[#8E877B] hover:text-[#E6C665] transition-colors py-1.5 px-2 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Owner Portal</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
