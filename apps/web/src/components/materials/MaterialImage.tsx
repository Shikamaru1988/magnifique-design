import { useState } from 'react';
import { Layers } from 'lucide-react';
import { getMaterialImage } from '../../../../../packages/shared/materialVisuals.ts';
import type { MaterialCategory } from '../../../../../packages/shared/types.ts';

interface MaterialImageProps {
  category: MaterialCategory;
  alt: string;
  className?: string;
}

export function MaterialImage({ category, alt, className = '' }: MaterialImageProps) {
  const [failed, setFailed] = useState(false);
  const src = getMaterialImage(category);
  const srcSet = src.endsWith('.webp') && !src.endsWith('-640.webp')
    ? `${src.replace(/\.webp$/, '-640.webp')} 640w, ${src} 1200w`
    : undefined;

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--md-surface-elevated)] text-[var(--md-muted)] ${className}`}
      >
        <Layers className="w-7 h-7 opacity-60" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes="(max-width: 767px) 100vw, 50vw"
      alt={alt}
      width={800}
      height={500}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
