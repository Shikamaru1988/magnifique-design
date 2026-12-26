import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import { pickLocalized } from '../../../../../packages/shared/i18n/index.ts';
import type { ExtractedLotItem, PublicLot } from '../../../../../packages/shared/types.ts';

interface LotFormRendererProps {
  lot: PublicLot;
  values: Record<string, string | number | boolean>;
  extractedHint?: ExtractedLotItem;
  onChange: (key: string, value: string | number | boolean) => void;
}

export function LotFormRenderer({ lot, values, extractedHint, onChange }: LotFormRendererProps) {
  const { locale, t } = useAppPreferences();

  return (
    <div className="p-6 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--md-border-subtle)] pb-3">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold">
            {pickLocalized(locale, lot.nameFr, lot.nameAr)}
          </h3>
          {extractedHint && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                extractedHint.confidence === 'VERIFIED' ? 'text-[var(--md-success)]' : 'text-[var(--md-warning)]'
              }`}
            >
              {extractedHint.confidence === 'VERIFIED' ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {extractedHint.confidence === 'VERIFIED'
                  ? t('audit.verifiedBadge')
                  : t('audit.toValidateBadge')}
                {' · '}
                {pickLocalized(locale, extractedHint.confidenceReasonFr, extractedHint.confidenceReasonAr)}
              </span>
            </div>
          )}
        </div>
        <span className="font-mono-tabular text-xs text-[var(--md-muted)]">
          {lot.unit}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {lot.formSchema.map((field) => {
          const inputId = `lot-${lot.id}-${field.key}`;
          const helpId = `${inputId}-help`;
          const rawVal = values[field.key];

          if (field.type === 'number') {
            return (
              <div key={field.key} className="space-y-1.5">
                <label htmlFor={inputId} className="block text-xs font-medium">
                  {pickLocalized(locale, field.labelFr, field.labelAr)}
                  {field.unit ? ` (${field.unit})` : ''}
                  {field.required ? ' *' : ''}
                </label>
                <input
                  id={inputId}
                  type="number"
                  inputMode="decimal"
                  min={field.min ?? 0}
                  max={field.max ?? 1000000}
                  step={field.unit === 'm' ? 0.1 : 1}
                  required={field.required}
                  aria-describedby={helpId}
                  value={rawVal === undefined ? '' : Number(rawVal)}
                  onChange={(e) => {
                    const num = e.target.value === '' ? 0 : Number(e.target.value);
                    onChange(field.key, Number.isFinite(num) ? num : 0);
                  }}
                  className="w-full min-h-[44px] px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
                />
                <p id={helpId} className="text-xs text-[var(--md-muted)]">
                  {pickLocalized(locale, field.helpFr, field.helpAr)}
                </p>
              </div>
            );
          }

          if (field.type === 'select' && field.options) {
            const currentValue =
              typeof rawVal === 'string' && rawVal ? rawVal : field.options[0]?.value ?? '';
            return (
              <div key={field.key} className="space-y-1.5">
                <label htmlFor={inputId} className="block text-xs font-medium">
                  {pickLocalized(locale, field.labelFr, field.labelAr)}
                  {field.required ? ' *' : ''}
                </label>
                <select
                  id={inputId}
                  aria-describedby={helpId}
                  value={currentValue}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
                >
                  {field.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {pickLocalized(locale, opt.labelFr, opt.labelAr)}
                    </option>
                  ))}
                </select>
                <p id={helpId} className="text-xs text-[var(--md-muted)]">
                  {pickLocalized(locale, field.helpFr, field.helpAr)}
                </p>
              </div>
            );
          }

          if (field.type === 'boolean') {
            const checked = rawVal === true;
            return (
              <div key={field.key} className="sm:col-span-2 space-y-1.5 pt-1">
                <label htmlFor={inputId} className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                  <input
                    id={inputId}
                    type="checkbox"
                    aria-describedby={helpId}
                    checked={checked}
                    onChange={(e) => onChange(field.key, e.target.checked)}
                    className="w-4 h-4 accent-[#9C5B25] rounded"
                  />
                  <span>
                    {pickLocalized(locale, field.labelFr, field.labelAr)} ({checked ? t('common.yes') : t('common.no')})
                  </span>
                </label>
                <p id={helpId} className="text-xs text-[var(--md-muted)]">
                  {pickLocalized(locale, field.helpFr, field.helpAr)}
                </p>
              </div>
            );
          }

          return (
            <div key={field.key} className="sm:col-span-2 space-y-1.5">
              <label htmlFor={inputId} className="block text-xs font-medium">
                {pickLocalized(locale, field.labelFr, field.labelAr)}
                {field.required ? ' *' : ''}
              </label>
              <textarea
                id={inputId}
                rows={3}
                required={field.required}
                aria-describedby={helpId}
                placeholder={
                  field.placeholderFr && field.placeholderAr
                    ? pickLocalized(locale, field.placeholderFr, field.placeholderAr)
                    : undefined
                }
                value={typeof rawVal === 'string' ? rawVal : ''}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
              />
              <p id={helpId} className="text-xs text-[var(--md-muted)]">
                {pickLocalized(locale, field.helpFr, field.helpAr)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
