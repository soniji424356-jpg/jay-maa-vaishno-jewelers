import { ArrowDown, MessageCircle } from 'lucide-react';
import { motion } from 'motion/react';
import type { ShopSettings } from '../types.ts';
import { buildWhatsappEnquiryUrl } from '../lib/whatsapp.ts';
import { JewelImage } from './JewelImage.tsx';

interface HeroSectionProps {
  settings: ShopSettings;
  totalDesigns: number;
  totalCategories: number;
  onExploreCatalogue: () => void;
}

export function HeroSection({
  settings,
  totalDesigns,
  totalCategories,
  onExploreCatalogue,
}: HeroSectionProps) {
  const whatsappUrl = buildWhatsappEnquiryUrl(settings);

  return (
    <section id="top" className="relative overflow-hidden border-b border-white/10 bg-[#08080A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-3"
          >
            <p className="text-[11px] font-medium tracking-[0.18em] uppercase text-[#D4AF37]">
              {settings.tagline} · {totalCategories} Departments · {totalDesigns} Designs
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight tracking-tight text-[#F6F1E7] [text-wrap:balance]">
              Royal Gold, Diamond &amp; Silver Showroom
            </h1>
            <p className="text-sm text-[#B5AEA2] leading-relaxed max-w-lg">
              Browse certified designs by design code, purity, and weight—then enquire or share
              directly on WhatsApp.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExploreCatalogue}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-[#08080A] gold-gradient-bg cursor-pointer min-h-[42px]"
              >
                <span>Browse Designs</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-[#F6F1E7] border border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors min-h-[42px]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>WhatsApp</span>
              </a>
            </div>
          </motion.div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#D4AF37]/20 bg-[#121216] aspect-[16/7] sm:aspect-[16/6] lg:aspect-[16/7]">
            <JewelImage
              src="/src/assets/images/hero_royal_bridal_gold_1795632934442.jpg"
              alt="Royal 22K Gold Bridal Jewellery Collection"
              className="w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08080A]/80 via-[#08080A]/15 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <span className="font-display text-base sm:text-lg font-semibold text-[#F6F1E7]">
                Maharani Kundan Bridal Collection
              </span>
              <span className="text-[11px] font-mono text-[#E6C665]">JMV-NCK-101</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
