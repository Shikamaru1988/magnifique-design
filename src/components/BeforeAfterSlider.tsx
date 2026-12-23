import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { useAppPreferences } from '../lib/i18nContext.tsx';

interface BeforeAfterSliderProps {
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeAlt: string;
  afterAlt: string;
  className?: string;
}

function buildLocalWebpSrcSet(url: string): string | undefined {
  if (/^\/images\/(realizations|hero)\/[^/]+\.webp$/.test(url) && !url.endsWith('-640.webp')) {
    return `${url.replace(/\.webp$/, '-640.webp')} 640w, ${url} 1200w`;
  }
  return undefined;
}

export function BeforeAfterSlider({
  beforeImageUrl,
  afterImageUrl,
  beforeAlt,
  afterAlt,
  className = '',
}: BeforeAfterSliderProps) {
  const { t } = useAppPreferences();
  const [position, setPosition] = useState(50);
  const [beforeError, setBeforeError] = useState(false);
  const [afterError, setAfterError] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(5, Math.min(95, Math.round(ratio))));
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setPosition((p) => Math.max(5, p - 5));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setPosition((p) => Math.min(95, p + 5));
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      setPosition((p) => Math.max(5, p - 15));
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      setPosition((p) => Math.min(95, p + 15));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPosition(5);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPosition(95);
    }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label={t('realizations.sliderAria')}
      aria-valuemin={5}
      aria-valuemax={95}
      aria-valuenow={position}
      aria-valuetext={`${position}%`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-[var(--md-border-subtle)] select-none touch-none cursor-ew-resize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-accent)] bg-[var(--md-surface-elevated)] ${className}`}
    >
      {/* After Image (Full layer) */}
      {!afterError ? (
        <img
          src={afterImageUrl}
          srcSet={buildLocalWebpSrcSet(afterImageUrl)}
          sizes="(max-width: 1023px) 100vw, 58vw"
          alt={afterAlt}
          width={960}
          height={600}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setAfterError(true)}
          className="absolute inset-0 h-full w-full object-cover pointer-events-none"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--md-muted)]">
          {afterAlt}
        </div>
      )}

      {/* Before Image (Clipped layer) */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        {!beforeError ? (
          <img
            src={beforeImageUrl}
            srcSet={buildLocalWebpSrcSet(beforeImageUrl)}
            sizes="(max-width: 1023px) 100vw, 58vw"
            alt={beforeAlt}
            width={960}
            height={600}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBeforeError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-xs text-[var(--md-muted)]">
            {beforeAlt}
          </div>
        )}
      </div>

      {/* Labels aligned strictly to left/right clip halves in both LTR and RTL */}
      <span className="pointer-events-none absolute top-2.5 left-2.5 bg-black/75 text-white text-xs font-medium px-2 py-0.5 rounded">
        {t('realizations.before')}
      </span>
      <span className="pointer-events-none absolute top-2.5 right-2.5 bg-black/75 text-white text-xs font-medium px-2 py-0.5 rounded">
        {t('realizations.after')}
      </span>

      {/* Divider Handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-sm"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white text-[var(--md-surface-ink)] shadow-md border border-[var(--md-border-strong)] flex items-center justify-center">
          <MoveHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
