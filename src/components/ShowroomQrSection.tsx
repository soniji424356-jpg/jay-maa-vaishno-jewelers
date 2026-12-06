import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, QrCode, Smartphone } from 'lucide-react';
import type { ShopSettings } from '../types.ts';
import { RoyalEmblem } from './RoyalLogo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface ShowroomQrSectionProps {
  settings: ShopSettings;
}

export function ShowroomQrSection({ settings }: ShowroomQrSectionProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [printQrDataUrl, setPrintQrDataUrl] = useState<string>('');

  const targetUrl = settings.qrBaseUrl?.trim() || (typeof window !== 'undefined' ? window.location.origin : '');

  useEffect(() => {
    if (!targetUrl) return;
    let cancelled = false;

    Promise.all([
      QRCode.toDataURL(targetUrl, {
        width: 480,
        margin: 2,
        color: {
          dark: '#E6C665',
          light: '#101014',
        },
        errorCorrectionLevel: 'H',
      }),
      QRCode.toDataURL(targetUrl, {
        width: 600,
        margin: 2,
        color: {
          dark: '#08080A',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'H',
      }),
    ])
      .then(([darkThemeQr, lightPrintQr]) => {
        if (!cancelled) {
          setQrDataUrl(darkThemeQr);
          setPrintQrDataUrl(lightPrintQr);
        }
      })
      .catch(() => {
        // Fallback handled in UI
      });

    return () => {
      cancelled = true;
    };
  }, [targetUrl]);

  const handleDownloadPng = () => {
    if (!printQrDataUrl) return;
    const link = document.createElement('a');
    link.href = printQrDataUrl;
    link.download = 'jay-maa-vaishno-jewelers-showroom-qr.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section id="showroom-qr" className="py-14 lg:py-20 border-b border-white/10 bg-[#08080A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#D4AF37]">
              In-Showroom Instant Access
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F6F1E7] [text-wrap:balance]">
              Scan to Browse on Your Phone
            </h2>
            <p className="text-base text-[#B5AEA2] leading-relaxed">
              Customers visiting {settings.shopName} can scan this QR code directly from their Android
              or iPhone camera to explore every bridal necklace, gold bangle, payal, and diamond ring
              without creating an account—and install it directly on their home screen.
            </p>

            <div className="pt-2 space-y-2 text-sm text-[#C8C0B4]">
              <div className="flex items-center gap-3">
                <Smartphone className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>Works smoothly on any Android or iOS browser</span>
              </div>
              <div className="flex items-center gap-3">
                <QrCode className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span className="font-mono text-xs text-[#A8A092] truncate">{targetUrl}</span>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!printQrDataUrl}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg disabled:opacity-50 cursor-pointer min-h-[46px]"
              >
                <Download className="w-4 h-4" />
                <span>Download QR PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium text-[#F6F1E7] border border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer min-h-[46px]"
              >
                <Printer className="w-4 h-4 text-[#D4AF37]" />
                <span>Print Showroom Standee</span>
              </button>
              <PWAInstallButton label="Add App to Home Screen" variant="outline" />
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div
              id="qr-print-standee"
              className="w-full max-w-sm rounded-2xl border border-[#D4AF37]/30 bg-[#101014] p-7 text-center"
            >
              <div className="flex items-center justify-center gap-2 mb-3">
                <RoyalEmblem className="w-7 h-7 shrink-0" logoUrl={settings.logoUrl} alt={settings.shopName} />
                <span className="font-display text-lg font-semibold tracking-wide text-[#E6C665]">
                  {settings.shopName}
                </span>
              </div>
              <p className="text-xs text-[#A8A092] mb-5">
                Scan to explore our live digital jewellery catalogue
              </p>

              <div className="mx-auto w-56 h-56 rounded-xl border border-[#D4AF37]/25 bg-[#101014] p-3 flex items-center justify-center">
                {qrDataUrl ? (
                  <>
                    <img
                      src={qrDataUrl}
                      alt={`Showroom QR code for ${settings.shopName}`}
                      className="w-full h-full object-contain print:hidden"
                    />
                    <img
                      src={printQrDataUrl}
                      alt={`Printable showroom QR code for ${settings.shopName}`}
                      className="w-full h-full object-contain hidden print:block"
                    />
                  </>
                ) : (
                  <span className="text-xs text-[#9B9488]">Generating QR...</span>
                )}
              </div>

              <p className="mt-4 text-xs font-mono text-[#D4AF37]">
                {settings.phoneDisplay}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
