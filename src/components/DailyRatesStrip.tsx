import type { DailyRates } from '../types.ts';

interface DailyRatesStripProps {
  rates: DailyRates;
}

function formatRateDate(isoString: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function DailyRatesStrip({ rates }: DailyRatesStripProps) {
  if (!rates || !rates.enabled) return null;

  const entries = [
    { label: 'Gold 24K', value: rates.gold24k },
    { label: 'Silver 100%', value: rates.silver100 },
  ].filter((item) => item.value && item.value.trim().length > 0);

  if (entries.length === 0) return null;

  const updatedLabel = formatRateDate(rates.updatedAt);

  return (
    <div
      role="region"
      aria-label="Today's 24K Gold and 100% Silver rates"
      className="bg-[#0C0C10] border-b border-[#D4AF37]/25"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-medium tracking-[0.14em] uppercase text-[#D4AF37]">
            Today’s Rate
          </span>
          {entries.map((entry, idx) => (
            <div key={entry.label} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <span aria-hidden="true" className="text-[#D4AF37]/50 mr-1.5">
                  ·
                </span>
              )}
              <span className="text-[#A8A092]">{entry.label}:</span>
              <span className="font-mono tabular-nums font-semibold text-[#F5E6B8]">
                {entry.value}
              </span>
            </div>
          ))}
        </div>

        {updatedLabel && (
          <span className="text-[11px] text-[#8E877B] whitespace-nowrap">
            Updated {updatedLabel}
          </span>
        )}
      </div>
    </div>
  );
}
