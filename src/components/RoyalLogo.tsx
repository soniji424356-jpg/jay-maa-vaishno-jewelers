import { useEffect, useId, useState } from 'react';

interface RoyalEmblemProps {
  className?: string;
  logoUrl?: string;
  alt?: string;
}

export function RoyalEmblem({ className = 'w-8 h-8', logoUrl, alt = 'Showroom Logo' }: RoyalEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `jmvRoyalGold-${uid}`;
  const sheenId = `jmvRoyalSheen-${uid}`;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={alt}
        onError={() => setImgFailed(true)}
        className={`${className} rounded-full object-cover border border-[#D4AF37]/60 bg-[#101014]`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="72" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2C2" />
          <stop offset="28%" stopColor="#E6C258" />
          <stop offset="55%" stopColor="#C8941C" />
          <stop offset="80%" stopColor="#F4DC8B" />
          <stop offset="100%" stopColor="#94680A" />
        </linearGradient>
        <radialGradient id={sheenId} cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#08080A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient royal medallion halo */}
      <circle cx="40" cy="40" r="36" fill={`url(#${sheenId})`} />

      {/* Outer royal double seal ring */}
      <circle cx="40" cy="40" r="36" stroke={`url(#${gradId})`} strokeWidth="1.6" strokeOpacity="0.85" />
      <circle
        cx="40"
        cy="40"
        r="32.2"
        stroke={`url(#${gradId})`}
        strokeWidth="0.9"
        strokeDasharray="2.2 2.8"
        strokeOpacity="0.7"
      />

      {/* Top sovereign pearl */}
      <circle cx="40" cy="12" r="2.2" fill={`url(#${gradId})`} />
      <circle cx="24" cy="18.5" r="1.7" fill={`url(#${gradId})`} />
      <circle cx="56" cy="18.5" r="1.7" fill={`url(#${gradId})`} />
      <circle cx="15.5" cy="26.5" r="1.5" fill={`url(#${gradId})`} />
      <circle cx="64.5" cy="26.5" r="1.5" fill={`url(#${gradId})`} />

      {/* 5-Point Royal Maharaja Crown */}
      <path
        d="M40 16L46.5 28L55 21.5L52 34L63 29L56.5 47H23.5L17 29L28 34L25 21.5L33.5 28L40 16Z"
        fill={`url(#${gradId})`}
        fillOpacity="0.12"
        stroke={`url(#${gradId})`}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />

      {/* Crown Base Engraved Band */}
      <path
        d="M22.5 51.5H57.5"
        stroke={`url(#${gradId})`}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M27.5 55.5H52.5"
        stroke={`url(#${gradId})`}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />

      {/* Center Faceted Royal Solitaire Diamond */}
      <path
        d="M40 27.5L47 36.5L40 44.5L33 36.5L40 27.5Z"
        fill={`url(#${gradId})`}
        fillOpacity="0.32"
        stroke={`url(#${gradId})`}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 36.5H44.5M40 30.5V41.5"
        stroke={`url(#${gradId})`}
        strokeWidth="0.9"
        strokeOpacity="0.85"
      />

      {/* Subtle Lotus Accent Beneath Crest */}
      <path
        d="M40 60.5C37.5 60.5 35.5 62.2 35 64C37.2 64.8 38.8 66 40 67C41.2 66 42.8 64.8 45 64C44.5 62.2 42.5 60.5 40 60.5Z"
        fill={`url(#${gradId})`}
        fillOpacity="0.75"
      />
    </svg>
  );
}
