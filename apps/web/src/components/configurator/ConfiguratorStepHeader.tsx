import { Save } from 'lucide-react';
import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { QuotePath } from '../../../../../packages/shared/types.ts';

interface ConfiguratorStepHeaderProps {
  step: number;
  canProceedToLots: boolean;
  quotePath: QuotePath;
  draftLink: string;
  onSelectStep: (step: number) => void;
  onSaveDraft: () => void;
}

export function ConfiguratorStepHeader({
  step,
  canProceedToLots,
  quotePath,
  draftLink,
  onSelectStep,
  onSaveDraft,
}: ConfiguratorStepHeaderProps) {
  const { t } = useAppPreferences();

  const steps = [
    { num: 1, label: t('cfg.step1') },
    { num: 2, label: t('cfg.step2') },
    { num: 3, label: t('cfg.step3') },
    { num: 4, label: t('cfg.step4') },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight">{t('cfg.title')}</h1>
          <p className="text-sm sm:text-base text-[var(--md-muted)]">{t('cfg.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={onSaveDraft}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-surface)] hover:border-[var(--md-border-accent)]"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('cfg.saveDraft')}</span>
        </button>
      </div>

      {quotePath === 'HYBRID' && (
        <div className="p-4 rounded-xl border border-[var(--md-border-accent)]/40 bg-[var(--md-accent-soft)] text-xs space-y-1">
          <div className="font-semibold text-[var(--md-accent)]">{t('audit.hybridBannerTitle')}</div>
          <p className="text-[var(--md-muted)]">{t('audit.hybridBannerDesc')}</p>
        </div>
      )}

      {draftLink && (
        <div className="p-3 rounded-lg border border-[var(--md-success)] bg-[var(--md-success-soft)] text-xs flex flex-wrap items-center gap-2">
          <span className="font-medium text-[var(--md-success)]">{t('cfg.draftSaved')}</span>
          <span className="font-mono-tabular break-all">{draftLink}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => {
              if (s.num <= 2 || canProceedToLots) onSelectStep(s.num);
            }}
            className={`px-3 py-2.5 text-xs font-semibold rounded-lg border text-start transition-colors ${
              step === s.num
                ? 'border-[var(--md-accent-cta)] bg-[var(--md-accent-cta)] text-white'
                : 'border-[var(--md-border-subtle)] bg-[var(--md-surface)] text-[var(--md-muted)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
