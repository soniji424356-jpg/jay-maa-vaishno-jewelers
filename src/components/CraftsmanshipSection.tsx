import { MapPin, MessageCircle, Phone, Clock } from 'lucide-react';
import type { ShopSettings } from '../types.ts';
import { buildWhatsappEnquiryUrl } from '../lib/whatsapp.ts';

interface CraftsmanshipSectionProps {
  settings: ShopSettings;
}

export function CraftsmanshipSection({ settings }: CraftsmanshipSectionProps) {
  const whatsappUrl = buildWhatsappEnquiryUrl(settings);

  return (
    <section id="craftsmanship" className="py-14 lg:py-20 border-b border-white/10 bg-[#0B0B0E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#D4AF37]">
              Royal Craftsmanship &amp; Trust
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F1E7] [text-wrap:balance]">
              Every Ornament Crafted With Certified Purity
            </h2>
            <p className="text-base text-[#B5AEA2] leading-relaxed">
              At {settings.shopName}, every piece is selected and inspected for hallmark purity,
              balanced gram weight, and heirloom finishing. Share any design code with our family
              showroom on WhatsApp to confirm availability, customization, or private viewing.
            </p>

            <div className="pt-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg min-h-[46px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat With Our Showroom</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-white/10 bg-[#121216] p-6 sm:p-8 space-y-6">
            <h3 className="font-display text-2xl font-semibold text-[#F6F1E7]">
              Visit {settings.shopName}
            </h3>

            <dl className="space-y-4 text-sm">
              <div className="flex items-start gap-3.5">
                <MapPin className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#9B9488]">Showroom Address</dt>
                  <dd className="text-[#F6F1E7] mt-0.5">
                    {settings.address}
                    {settings.city ? `, ${settings.city}` : ''}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#9B9488]">Showroom Hours</dt>
                  <dd className="text-[#F6F1E7] mt-0.5">{settings.hours}</dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Phone className="w-4 h-4 text-[#D4AF37] mt-1 shrink-0" />
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#9B9488]">Direct Contact</dt>
                  <dd className="text-[#F6F1E7] font-mono tabular-nums mt-0.5">{settings.phoneDisplay}</dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
