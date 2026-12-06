import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Share2, X } from 'lucide-react';
import type { Category, Product, ShopSettings } from '../types.ts';
import { buildWhatsappEnquiryUrl, buildWhatsappShareUrl } from '../lib/whatsapp.ts';
import { JewelImage } from './JewelImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  categories: Category[];
  settings: ShopSettings;
  onClose: () => void;
}

export function ProductDetailModal({
  product,
  categories,
  settings,
  onClose,
}: ProductDetailModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const categoryName =
    categories.find((c) => c.id === product.categoryId)?.name || 'Jewellery';
  const whatsappInquiryUrl = buildWhatsappEnquiryUrl(settings, product, categoryName);
  const whatsappShareUrl = buildWhatsappShareUrl(settings, product, categoryName);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(product.designCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked in restricted context; ignore gracefully
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-2xl bg-[#101014] border border-[#D4AF37]/30 overflow-hidden shadow-2xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close design details"
          className="absolute top-3 right-3 z-20 w-11 h-11 inline-flex items-center justify-center rounded-full bg-[#08080A]/80 border border-white/15 text-[#F6F1E7] hover:border-[#D4AF37] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Sticky Photograph */}
          <div className="md:col-span-6 bg-[#16161B] aspect-[4/3] md:aspect-auto md:min-h-[460px] relative">
            <JewelImage
              src={product.imageUrl}
              alt={`${product.name} (${product.designCode})`}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Right Specification Sheet (No Price Displayed) */}
          <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#A8A092] mb-2">
                <span>{categoryName}</span>
                {product.isFeatured && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E6C665]">Showroom Signature</span>
                  </>
                )}
              </div>

              <h2
                id="product-detail-title"
                className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F1E7] leading-tight mb-4"
              >
                {product.name}
              </h2>

              {product.description && (
                <p className="text-sm text-[#B5AEA2] leading-relaxed mb-6">
                  {product.description}
                </p>
              )}

              {/* Structured Specification List */}
              <dl className="divide-y divide-white/10 border-y border-white/10 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#9B9488]">Design Code</dt>
                  <dd className="flex items-center gap-2 font-mono text-[#E6C665] font-medium">
                    <span>{product.designCode}</span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      aria-label="Copy design code"
                      className="p-1.5 rounded-md hover:bg-white/10 text-[#C8C0B4] hover:text-[#F6F1E7] transition-colors cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-[#E6C665]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#9B9488]">Category</dt>
                  <dd className="text-[#F6F1E7] font-medium">{categoryName}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#9B9488]">Purity / Carat</dt>
                  <dd className="text-[#F6F1E7] font-medium text-right">{product.purity}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#9B9488]">Gross Weight</dt>
                  <dd className="font-mono tabular-nums text-[#F6F1E7] font-medium">
                    {product.weight}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-3">
              <a
                href={whatsappInquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg transition-transform active:scale-[0.98]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enquire on WhatsApp</span>
              </a>

              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-medium text-[#F6F1E7] border border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
              >
                <Share2 className="w-4 h-4 text-[#D4AF37]" />
                <span>Share Design on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
