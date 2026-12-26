import type { FormEvent } from 'react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { ClientRole, QuoteKind } from '../../../../../packages/shared/types.ts';

interface ClientContactStepProps {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientCompany: string;
  clientRole: ClientRole;
  quoteKind: QuoteKind;
  parentQuoteRef: string;
  validityDays: number;
  submitting: boolean;
  submitError: string;
  onChangeName: (v: string) => void;
  onChangeEmail: (v: string) => void;
  onChangePhone: (v: string) => void;
  onChangeCompany: (v: string) => void;
  onChangeRole: (v: ClientRole) => void;
  onChangeQuoteKind: (v: QuoteKind) => void;
  onChangeParentQuoteRef: (v: string) => void;
  onChangeValidityDays: (v: number) => void;
  onPrev: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function ClientContactStep({
  clientName,
  clientEmail,
  clientPhone,
  clientCompany,
  clientRole,
  quoteKind,
  parentQuoteRef,
  validityDays,
  submitting,
  submitError,
  onChangeName,
  onChangeEmail,
  onChangePhone,
  onChangeCompany,
  onChangeRole,
  onChangeQuoteKind,
  onChangeParentQuoteRef,
  onChangeValidityDays,
  onPrev,
  onSubmit,
}: ClientContactStepProps) {
  const { t } = useAppPreferences();

  return (
    <form
      onSubmit={onSubmit}
      className="p-6 sm:p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-5"
    >
      {submitError && (
        <div
          role="alert"
          className="p-3 rounded-lg border border-[var(--md-error)]/50 bg-[var(--md-error-soft)] text-sm text-[var(--md-error)]"
        >
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="q-name" className="block text-xs font-medium">
            {t('cfg.clientName')} *
          </label>
          <input
            id="q-name"
            required
            minLength={2}
            value={clientName}
            onChange={(e) => onChangeName(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="q-email" className="block text-xs font-medium">
            {t('cfg.clientEmail')} *
          </label>
          <input
            id="q-email"
            type="email"
            required
            value={clientEmail}
            onChange={(e) => onChangeEmail(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="q-phone" className="block text-xs font-medium">
            {t('cfg.clientPhone')} *
          </label>
          <input
            id="q-phone"
            required
            minLength={8}
            value={clientPhone}
            onChange={(e) => onChangePhone(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="q-company" className="block text-xs font-medium">
            {t('cfg.clientCompany')}
          </label>
          <input
            id="q-company"
            value={clientCompany}
            onChange={(e) => onChangeCompany(e.target.value)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="q-role" className="block text-xs font-medium">
            {t('cfg.clientRole')} *
          </label>
          <select
            id="q-role"
            value={clientRole}
            onChange={(e) => onChangeRole(e.target.value as ClientRole)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="PROMOTEUR">{t('role.promoteur')}</option>
            <option value="ARCHITECTE">{t('role.architecte')}</option>
            <option value="EG">{t('role.eg')}</option>
            <option value="MO">{t('role.mo')}</option>
            <option value="ACHETEUR_PUBLIC">{t('role.acheteurPublic')}</option>
            <option value="PARTICULIER">{t('role.particulier')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="q-kind" className="block text-xs font-medium">
            {t('cfg.quoteKindLabel')}
          </label>
          <select
            id="q-kind"
            value={quoteKind}
            onChange={(e) => onChangeQuoteKind(e.target.value as QuoteKind)}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="initial">{t('cfg.quoteKind.initial')}</option>
            <option value="amendment">{t('cfg.quoteKind.amendment')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="q-validity" className="block text-xs font-medium">
            {t('cfg.validityDaysLabel')}
          </label>
          <select
            id="q-validity"
            value={String(validityDays)}
            onChange={(e) => onChangeValidityDays(Number(e.target.value) || 30)}
            className="w-full px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="15">15 {t('cfg.daysUnit')}</option>
            <option value="30">30 {t('cfg.daysUnit')}</option>
            <option value="45">45 {t('cfg.daysUnit')}</option>
            <option value="60">60 {t('cfg.daysUnit')}</option>
            <option value="90">90 {t('cfg.daysUnit')}</option>
          </select>
        </div>

        {quoteKind === 'amendment' && (
          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="q-parent-ref" className="block text-xs font-medium">
              {t('cfg.parentQuoteRefLabel')} *
            </label>
            <input
              id="q-parent-ref"
              required
              minLength={4}
              maxLength={40}
              placeholder="ex: MD-2026-0001"
              value={parentQuoteRef}
              onChange={(e) => onChangeParentQuoteRef(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
            />
          </div>
        )}
      </div>

      <div className="flex justify-between pt-2">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-3 text-sm font-medium rounded-lg border border-[var(--md-border-subtle)]"
        >
          {t('cfg.prev')}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90 disabled:opacity-50"
        >
          {submitting ? t('cfg.submitting') : t('cfg.submit')}
        </button>
      </div>
    </form>
  );
}
