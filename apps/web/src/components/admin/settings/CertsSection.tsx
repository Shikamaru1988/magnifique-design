import { useAppPreferences } from '../../../lib/i18nContext.tsx';
import type { PublicSettings } from '../../../../../../packages/shared/types.ts';

interface CertsSectionProps {
  form: PublicSettings;
  setForm: (next: PublicSettings) => void;
  certsText: string;
  setCertsText: (next: string) => void;
  inputClass: string;
}

export function CertsSection({
  form,
  setForm,
  certsText,
  setCertsText,
  inputClass,
}: CertsSectionProps) {
  const { t } = useAppPreferences();
  return (
    <div className="space-y-4">
      <label className="block text-xs space-y-1">
        <span>{t('admin.companyCertificatesLabel')}</span>
        <textarea
          rows={4}
          value={certsText}
          onChange={(e) => setCertsText(e.target.value)}
          placeholder={t('admin.companyCertificatesPlaceholder')}
          className={`${inputClass} font-mono-tabular`}
        />
        <span className="block text-[11px] text-[#5C606B] dark:text-[#9BA1AE]">
          {t('admin.companyCertificatesHint')}
        </span>
      </label>
      <label className="block text-xs space-y-1">
        <span>Note de pied de page PDF (FR)</span>
        <textarea
          rows={2}
          value={form.pdfFooterFr ?? ''}
          onChange={(e) => setForm({ ...form, pdfFooterFr: e.target.value })}
          placeholder="Document estimatif non contractuel avant visite métrée et validation Diagnostic Chantier."
          className={inputClass}
        />
      </label>
      <label className="block text-xs space-y-1">
        <span>Note de pied de page PDF (AR)</span>
        <textarea
          rows={2}
          dir="rtl"
          value={form.pdfFooterAr ?? ''}
          onChange={(e) => setForm({ ...form, pdfFooterAr: e.target.value })}
          placeholder="وثيقة تقديرية غير تعاقدية قبل المعاينة الميدانية."
          className={inputClass}
        />
      </label>
    </div>
  );
}
