import { useState } from 'react';
import { RoyalEmblem } from './RoyalLogo.tsx';

interface JewelImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function JewelImage({ src, alt, className = 'w-full h-full object-cover' }: JewelImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#16161B] via-[#0E0E12] to-[#1A160B] p-6 text-center">
        <RoyalEmblem className="w-12 h-12 opacity-60 mb-3" />
        <span className="text-xs tracking-wide text-[#A8A092] line-clamp-2 max-w-[200px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
