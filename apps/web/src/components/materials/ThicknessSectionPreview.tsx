import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Ruler } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import {
  getMaterialThicknessProfile,
  resolveThicknessOption,
  type MaterialThicknessOption,
  type MaterialThicknessProfile,
} from '../../../../../packages/shared/materialVisuals.ts';
import type { MaterialReference } from '../../../../../packages/shared/types.ts';
import { MaterialImage } from './MaterialImage.tsx';

interface ThicknessSectionPreviewProps {
  material: MaterialReference;
}

interface CrossSectionColors {
  facing: string;
  core: string;
  coreHatch: string;
  backSkin: string;
  edge: string;
  airGapBg: string;
}

function getSectionColors(profile: MaterialThicknessProfile, category: MaterialReference['category']): CrossSectionColors {
  if (category === 'fibrociment') {
    return {
      facing: '#B9B4AA',
      core: '#9D978C',
      coreHatch: '#787268',
      backSkin: '#8A8479',
      edge: '#474C57',
      airGapBg: 'rgba(156, 91, 37, 0.08)',
    };
  }
  if (category === 'alucobond') {
    return {
      facing: '#B89B72',
      core: '#2D3139',
      coreHatch: '#4D5361',
      backSkin: '#8B909A',
      edge: '#9C7B50',
      airGapBg: 'rgba(156, 91, 37, 0.08)',
    };
  }
  if (category === 'mur_rideau') {
    return {
      facing: '#7EAEC8',
      core: '#DCECF5',
      coreHatch: '#6BA0BD',
      backSkin: '#5F93B0',
      edge: '#2F3542',
      airGapBg: 'rgba(72, 130, 165, 0.12)',
    };
  }
  // trespa_hpl
  return {
    facing: '#7A5236',
    core: '#242220',
    coreHatch: '#443E39',
    backSkin: '#5E4635',
    edge: '#383C46',
    airGapBg: 'rgba(156, 91, 37, 0.08)',
  };
}

function CrossSectionSvg({
  material,
  profile,
  option,
  extLabel,
  intLabel,
  airGapShort,
  returnShort,
}: {
  material: MaterialReference;
  profile: MaterialThicknessProfile;
  option: MaterialThicknessOption;
  extLabel: string;
  intLabel: string;
  airGapShort: string;
  returnShort: string;
}) {
  const colors = getSectionColors(profile, material.category);
  const isGlazing = profile.kind === 'insulated_glazing';
  const isMonolithic = profile.kind === 'monolithic_panel';
  const isAcp = profile.kind === 'acp_sandwich';

  // Relative scale width so changing thickness visibly updates the cross-section.
  const maxOptionMm = Math.max(...profile.options.map((o) => o.mm));
  const minPanelPx = isMonolithic ? 22 : isGlazing ? 44 : 26;
  const maxPanelPx = isMonolithic ? 58 : isGlazing ? 92 : 66;
  const ratio =
    maxOptionMm === profile.options[0].mm
      ? 0.5
      : (option.mm - profile.options[0].mm) / (maxOptionMm - profile.options[0].mm);
  const panelTotalW = Math.round(minPanelPx + ratio * (maxPanelPx - minPanelPx));

  // Skin thickness proportional to layer type (kept legible at CAD scale)
  const frontSkinW = isMonolithic ? 6 : isGlazing ? Math.max(8, Math.round(panelTotalW * 0.22)) : 6;
  const backSkinW = isMonolithic ? 0 : isGlazing ? Math.max(8, Math.round(panelTotalW * 0.22)) : 5;
  const coreW = Math.max(10, panelTotalW - frontSkinW - backSkinW);

  // Air gap / cavity / thermal break width
  const cavityW = Math.min(54, Math.max(30, Math.round(26 + option.airGapMm * 0.55)));
  const returnH = Math.min(44, Math.max(22, Math.round(18 + option.returnEdgeMm * 0.5)));

  const startX = 68;
  const topY = 46;
  const height = 114;
  const bottomY = topY + height;
  const panelEndX = startX + panelTotalW;
  const cavityStartX = panelEndX;
  const cavityEndX = cavityStartX + cavityW;
  const structureX = cavityEndX;
  const hatchId = `md-hatch-${material.category}-${option.mm}`;

  return (
    <svg
      viewBox="0 0 360 222"
      className="w-full h-auto block"
      role="img"
      aria-label={`${material.brandOrSupplier} ${option.mm} mm`}
    >
      <defs>
        <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={colors.coreHatch} strokeWidth="1.2" opacity="0.55" />
        </pattern>
        <pattern id={`grid-${hatchId}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.09" />
        </pattern>
      </defs>

      {/* Subtle architectural drafting grid */}
      <rect x="0" y="0" width="360" height="222" fill={`url(#grid-${hatchId})`} className="text-[#5C606B] dark:text-[#9BA1AE]" />

      {/* EXT / INT orientation markers */}
      <text
        x="22"
        y={topY + height / 2 - 4}
        textAnchor="middle"
        className="fill-[#9C5B25] dark:fill-[#E09250] text-[9px] font-semibold tracking-wider"
      >
        {extLabel}
      </text>
      <line x1="38" y1={topY + 12} x2="38" y2={bottomY - 12} stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.35" />
      <text
        x="338"
        y={topY + height / 2 - 4}
        textAnchor="middle"
        className="fill-[#5C606B] dark:fill-[#9BA1AE] text-[9px] font-semibold tracking-wider"
      >
        {intLabel}
      </text>

      {/* Backing structure (wall / mullion reference block) */}
      <rect
        x={structureX}
        y={topY - 8}
        width="46"
        height={height + 16}
        fill={isGlazing ? '#3A404D' : '#6A6F7A'}
        opacity="0.22"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.4"
      />
      {/* Substructure vertical rail / bracket */}
      <rect
        x={structureX - 8}
        y={topY + 14}
        width="8"
        height={height - 28}
        fill={colors.edge}
        opacity="0.85"
      />

      {/* Air gap / thermal break cavity */}
      <rect
        x={cavityStartX}
        y={topY}
        width={cavityW}
        height={height}
        fill={colors.airGapBg}
        stroke={colors.edge}
        strokeWidth="0.6"
        strokeDasharray="3 3"
        strokeOpacity="0.45"
      />
      {/* Ventilated airflow arrows for facade cladding (or thermal spacer bars for glazing) */}
      {isGlazing ? (
        <>
          <rect x={cavityStartX + 4} y={topY + 10} width={cavityW - 8} height="8" rx="1" fill="#2A2F3A" opacity="0.7" />
          <rect x={cavityStartX + 4} y={bottomY - 18} width={cavityW - 8} height="8" rx="1" fill="#2A2F3A" opacity="0.7" />
        </>
      ) : (
        <g stroke="#9C5B25" strokeWidth="1.2" opacity="0.75" fill="none">
          <line x1={cavityStartX + cavityW / 2} y1={bottomY - 14} x2={cavityStartX + cavityW / 2} y2={topY + 16} strokeDasharray="4 3" />
          <polyline points={`${cavityStartX + cavityW / 2 - 4},${topY + 21} ${cavityStartX + cavityW / 2},${topY + 15} ${cavityStartX + cavityW / 2 + 4},${topY + 21}`} />
        </g>
      )}

      {/* Main panel / glazing layers */}
      {/* Front facing / outer skin */}
      <rect
        x={startX}
        y={topY}
        width={frontSkinW}
        height={height}
        fill={colors.facing}
        stroke={option.inRange ? '#17181C' : '#B45309'}
        strokeWidth="0.8"
      />
      {/* Core */}
      <rect
        x={startX + frontSkinW}
        y={topY}
        width={coreW}
        height={height}
        fill={colors.core}
        stroke={option.inRange ? '#17181C' : '#B45309'}
        strokeWidth="0.6"
      />
      <rect
        x={startX + frontSkinW}
        y={topY}
        width={coreW}
        height={height}
        fill={`url(#${hatchId})`}
      />
      {/* Back balancing skin / inner glass */}
      {!isMonolithic && backSkinW > 0 && (
        <rect
          x={startX + frontSkinW + coreW}
          y={topY}
          width={backSkinW}
          height={height}
          fill={colors.backSkin}
          stroke={option.inRange ? '#17181C' : '#B45309'}
          strokeWidth="0.8"
        />
      )}

      {/* Folded return edge / cassette flange / joint cap at bottom */}
      {isAcp ? (
        <path
          d={`M ${startX} ${bottomY} L ${startX} ${bottomY + 4} L ${startX + Math.min(cavityW + panelTotalW - 6, returnH + panelTotalW)} ${bottomY + 4} L ${startX + Math.min(cavityW + panelTotalW - 6, returnH + panelTotalW)} ${bottomY - 10}`}
          fill="none"
          stroke={colors.edge}
          strokeWidth="3.5"
          strokeLinejoin="miter"
        />
      ) : (
        <rect
          x={startX}
          y={bottomY - 5}
          width={Math.min(cavityW + panelTotalW - 4, panelTotalW + Math.round(returnH * 0.65))}
          height="5"
          fill={colors.edge}
          opacity="0.9"
        />
      )}

      {/* Outer highlight rim when out of range */}
      {!option.inRange && (
        <rect
          x={startX - 2}
          y={topY - 2}
          width={panelTotalW + 4}
          height={height + 4}
          fill="none"
          stroke="#D97706"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
      )}

      {/* Top Dimension Caliper: Panel / Glazing Thickness (mm) */}
      <g className={option.inRange ? 'text-[#9C5B25] dark:text-[#E09250]' : 'text-amber-600 dark:text-amber-400'}>
        <line x1={startX} y1={topY - 22} x2={startX} y2={topY - 6} stroke="currentColor" strokeWidth="1" />
        <line x1={panelEndX} y1={topY - 22} x2={panelEndX} y2={topY - 6} stroke="currentColor" strokeWidth="1" />
        <line x1={startX} y1={topY - 16} x2={panelEndX} y2={topY - 16} stroke="currentColor" strokeWidth="1.3" />
        <circle cx={startX} cy={topY - 16} r="2" fill="currentColor" />
        <circle cx={panelEndX} cy={topY - 16} r="2" fill="currentColor" />
        <text
          x={startX + panelTotalW / 2}
          y={topY - 25}
          textAnchor="middle"
          fill="currentColor"
          className="text-[11px] font-bold"
        >
          {option.mm} mm
        </text>
      </g>

      {/* Top Dimension Caliper: Air Gap / Thermal Break (mm) */}
      <g className="text-[#5C606B] dark:text-[#9BA1AE]">
        <line x1={cavityEndX} y1={topY - 22} x2={cavityEndX} y2={topY - 6} stroke="currentColor" strokeWidth="0.9" />
        <line x1={cavityStartX} y1={topY - 16} x2={cavityEndX} y2={topY - 16} stroke="currentColor" strokeWidth="1" />
        <circle cx={cavityEndX} cy={topY - 16} r="1.8" fill="currentColor" />
        <text
          x={cavityStartX + cavityW / 2}
          y={topY - 25}
          textAnchor="middle"
          fill="currentColor"
          className="text-[10px] font-semibold"
        >
          {option.airGapMm} mm
        </text>
      </g>

      {/* Bottom Dimension Annotation: Return Edge / Mullion */}
      <g className="text-[#5C606B] dark:text-[#9BA1AE]">
        <line x1={startX} y1={bottomY + 18} x2={cavityEndX} y2={bottomY + 18} stroke="currentColor" strokeWidth="0.9" />
        <line x1={startX} y1={bottomY + 12} x2={startX} y2={bottomY + 23} stroke="currentColor" strokeWidth="0.9" />
        <line x1={cavityEndX} y1={bottomY + 12} x2={cavityEndX} y2={bottomY + 23} stroke="currentColor" strokeWidth="0.9" />
        <text
          x={(startX + cavityEndX) / 2}
          y={bottomY + 32}
          textAnchor="middle"
          fill="currentColor"
          className="text-[9.5px] font-medium"
        >
          {returnShort}: {option.returnEdgeMm} mm · {airGapShort}: {option.airGapMm} mm
        </text>
      </g>
    </svg>
  );
}

export function ThicknessSectionPreview({ material }: ThicknessSectionPreviewProps) {
  const { locale, t } = useAppPreferences();
  const profile = getMaterialThicknessProfile(material);
  const [selectedMm, setSelectedMm] = useState<number>(profile.defaultMm);

  useEffect(() => {
    setSelectedMm(getMaterialThicknessProfile(material).defaultMm);
  }, [material.slug, material.category]);

  const option = resolveThicknessOption(profile, selectedMm);
  const title = pickLocalized(locale, material.nameFr, material.nameAr);
  const colors = getSectionColors(profile, material.category);

  return (
    <section
      aria-labelledby="thickness-section-heading"
      className="space-y-4 pt-5 border-t border-[var(--md-border-subtle)] print:border-black/20"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3
            id="thickness-section-heading"
            className="text-xs font-semibold uppercase tracking-wider text-[var(--md-muted)] flex items-center gap-1.5 print:text-black/70"
          >
            <Ruler className="w-3.5 h-3.5 text-[var(--md-accent)] print:text-black" aria-hidden="true" />
            <span>{t('thickness.title')}</span>
          </h3>
          <p className="text-xs text-[var(--md-muted)] leading-relaxed print:text-black/70">
            {t('thickness.subtitle')}
          </p>
        </div>
        <div className="text-xs font-mono-tabular flex items-center gap-2">
          <span className="text-[var(--md-muted)] print:text-black/70">
            {t('thickness.rangeLabel')} : <strong className="text-[var(--md-text)] print:text-black">{profile.rangeLabel}</strong>
          </span>
        </div>
      </div>

      {/* Interactive Thickness Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label={t('thickness.selectorLabel')}
          className="no-print flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[var(--md-surface-elevated)] border border-[var(--md-border-subtle)]"
        >
          {profile.options.map((item) => {
            const active = item.mm === option.mm;
            return (
              <button
                key={item.mm}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedMm(item.mm)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono-tabular font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? item.inRange
                      ? 'bg-[var(--md-surface)] text-[var(--md-surface-ink)] dark:text-white shadow-sm'
                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 ring-1 ring-amber-500/60'
                    : item.inRange
                      ? 'text-[var(--md-muted)] hover:text-[var(--md-text)]'
                      : 'text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200'
                }`}
              >
                {!item.inRange && <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{item.mm} mm</span>
              </button>
            );
          })}
        </div>

        {/* Status text (icon + explicit label, never hue-only) */}
        <div
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            option.inRange
              ? 'text-emerald-700 dark:text-emerald-400 print:text-black'
              : 'text-amber-700 dark:text-amber-400 print:text-black'
          }`}
        >
          {option.inRange ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {option.inRange ? t('thickness.inRangeBadge') : t('thickness.outOfRangeBadge')} ·{' '}
            <span className="font-mono-tabular">{option.mm} mm</span>
          </span>
        </div>
      </div>

      {/* 2-Column Side-by-Side: Dynamic SVG Cross-Section + Reference Family Photo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* CAD Schematic Cross-Section */}
        <div
          dir="ltr"
          className="rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)] p-3 flex flex-col justify-between gap-2 print:bg-white print:border-black/20"
        >
          <CrossSectionSvg
            material={material}
            profile={profile}
            option={option}
            extLabel={t('thickness.exteriorSide')}
            intLabel={t('thickness.interiorSide')}
            airGapShort={t('thickness.airGapStat')}
            returnShort={t('thickness.returnEdgeStat')}
          />
          <div className="text-xs text-[var(--md-muted)] text-center print:text-black/60">
            {t('thickness.scaleNote')}
          </div>
        </div>

        {/* Verified Family Reference Photo */}
        <figure className="relative rounded-lg border border-[var(--md-border-subtle)] overflow-hidden bg-[var(--md-canvas)] min-h-[210px] flex flex-col">
          <MaterialImage
            category={material.category}
            alt={t('materials.familyVisualAlt').replace('{name}', title)}
            className="w-full h-full flex-1 aspect-[4/3] md:aspect-auto"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3.5 py-2.5 text-xs font-medium text-white leading-snug">
            {t('materials.previewDisclaimer')}
          </figcaption>
        </figure>
      </div>

      {/* Out-of-range manufacturer alert */}
      {!option.inRange && option.outOfRangeKey && (
        <div
          role="alert"
          className="p-3 rounded-lg border border-amber-500/50 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 flex items-start gap-2.5 text-xs leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div>
            <strong className="font-semibold">{t('thickness.outOfRangeBadge')} ({option.mm} mm) : </strong>
            <span>{t(option.outOfRangeKey)}</span>
          </div>
        </div>
      )}

      {/* Dynamic linked specifications strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-lg bg-[var(--md-canvas)] border border-[var(--md-border-subtle)] print:bg-white print:border-black/20">
        <div>
          <div className="text-xs text-[var(--md-muted)] print:text-black/60">
            {t('thickness.weightLabel')}
          </div>
          <div className="font-mono-tabular text-sm font-semibold">
            {option.weightKgM2.toFixed(1)} {t('thickness.weightUnit')}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--md-muted)] print:text-black/60">
            {t('thickness.airGapStat')}
          </div>
          <div className="font-mono-tabular text-sm font-semibold">{option.airGapMm} mm</div>
        </div>
        <div>
          <div className="text-xs text-[var(--md-muted)] print:text-black/60">
            {t('thickness.returnEdgeStat')}
          </div>
          <div className="font-mono-tabular text-sm font-semibold">{option.returnEdgeMm} mm</div>
        </div>
        <div className="sm:col-span-3 pt-2.5 border-t border-[var(--md-border-subtle)] print:border-black/15">
          <div className="text-xs text-[var(--md-muted)] mb-0.5 print:text-black/60">
            {t('thickness.usageLabel')}
          </div>
          <div className="text-xs leading-relaxed text-[var(--md-text)] print:text-black">
            {t(option.usageKey)}
          </div>
        </div>
      </div>

      {/* Compact layer legend */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[var(--md-muted)] print:text-black/80">
        <li className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs shrink-0 border border-black/20" style={{ backgroundColor: colors.facing }} aria-hidden="true" />
          <span>{t(profile.facingLabelKey)}</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs shrink-0 border border-black/20" style={{ backgroundColor: colors.core }} aria-hidden="true" />
          <span>{t(profile.coreLabelKey)}</span>
        </li>
        {profile.backLabelKey && (
          <li className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-xs shrink-0 border border-black/20" style={{ backgroundColor: colors.backSkin }} aria-hidden="true" />
            <span>{t(profile.backLabelKey)}</span>
          </li>
        )}
        <li className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs shrink-0 border border-dashed border-[var(--md-border-accent)]/70" style={{ backgroundColor: colors.airGapBg }} aria-hidden="true" />
          <span>{t(profile.airGapLabelKey)}</span>
        </li>
        <li className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: colors.edge }} aria-hidden="true" />
          <span>{t(profile.returnEdgeLabelKey)}</span>
        </li>
      </ul>
    </section>
  );
}
