import { useEffect, useState } from 'react';
import { LotIcon } from './LotIcon.tsx';
import type { LotSlug } from '../../../../packages/shared/types.ts';

interface LotImageProps {
  slug: LotSlug;
  imageUrl?: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  imgClassName?: string;
  sizes?: string;
  priority?: boolean;
}

const DEFAULT_LOT_PREFIX = '/images/lots/';

export function resolveLotImageUrl(slug: LotSlug, imageUrl?: string): string {
  const trimmed = imageUrl?.trim();
  return trimmed ? trimmed : `${DEFAULT_LOT_PREFIX}${slug}.webp`;
}

export function LotImage({
  slug,
  imageUrl,
  alt,
  className = '',
  aspectClassName = 'aspect-[16/10]',
  imgClassName = '',
  sizes = '(max-width: 767px) 100vw, (max-width: 1280px) 50vw, 600px',
  priority = false,
}: LotImageProps) {
  const src = resolveLotImageUrl(slug, imageUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const isLocalDefaultWebp =
    src.startsWith(DEFAULT_LOT_PREFIX) &&
    src.endsWith('.webp') &&
    !src.endsWith('-640.webp');

  const srcSet = isLocalDefaultWebp
    ? `${src.replace(/\.webp$/, '-640.webp')} 640w, ${src} 1200w`
    : undefined;

  if (failed) {
    return (
      <div
        className={`relative overflow-hidden ${aspectClassName} bg-[var(--md-surface-elevated)] flex items-center justify-center ${className}`}
        aria-label={alt}
      >
        <LotIcon slug={slug} className="w-7 h-7 text-[var(--md-accent)]/80" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${aspectClassName} bg-[var(--md-surface-elevated)] ${className}`}
    >
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        width={1200}
        height={750}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
