import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  label?: string;
  variant?: 'gold' | 'outline';
}

export function PWAInstallButton({
  label = 'Add App to Home Screen',
  variant = 'outline',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-medium min-h-[46px] cursor-pointer transition-colors ${
          variant === 'gold'
            ? 'text-[#08080A] font-semibold gold-gradient-bg'
            : 'text-[#F6F1E7] border border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#D4AF37]/10'
        }`}
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0 text-[#D4AF37]" />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/30 bg-[#101014] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 id="pwa-guide-title" className="font-display text-2xl font-semibold text-[#F6F1E7]">
                Add to Phone Home Screen
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#A8A092] hover:text-[#F6F1E7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#C8C0B4] list-decimal list-inside leading-relaxed">
                <li>
                  Open this website in <strong className="text-[#F6F1E7]">Safari</strong> on your iPhone or iPad.
                </li>
                <li>
                  Tap the <strong className="text-[#F6F1E7]">Share</strong> icon at the bottom toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#E6C665]">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#C8C0B4] list-decimal list-inside leading-relaxed">
                <li>
                  Open this website in <strong className="text-[#F6F1E7]">Google Chrome</strong> on your Android phone.
                </li>
                <li>
                  Tap the <strong className="text-[#F6F1E7]">3 dots (⋮)</strong> menu in the top-right corner of Chrome.
                </li>
                <li>
                  Tap <strong className="text-[#E6C665]">Add to Home screen</strong> or <strong className="text-[#E6C665]">Install app</strong>.
                </li>
              </ol>
            )}

            <p className="text-xs text-[#9B9488] pt-1">
              Once added, the JAY MAA VAISHNO JEWELER’S icon will appear directly on your phone’s home screen like a real app.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-lg text-sm font-semibold text-[#08080A] gold-gradient-bg cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#121216] px-3.5 py-2 text-xs font-medium text-[#F5E6B8] shadow-xl">
      <WifiOff className="w-3.5 h-3.5 text-[#D4AF37]" />
      <span>Offline Mode — Viewing saved showroom catalogue</span>
    </div>
  );
}
