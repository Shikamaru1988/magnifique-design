import type { PublicSettings } from '../../../../../../packages/shared/types.ts';

interface SectionProps {
  form: PublicSettings;
  setForm: (next: PublicSettings) => void;
  inputClass: string;
}

export function PricingSection({ form, setForm, inputClass }: SectionProps) {
  return (
    <div className="space-y-4">
      <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#E5E2DC] dark:border-[#232834] cursor-pointer">
        <input
          type="checkbox"
          checked={form.showEurEstimate === true}
          onChange={(e) => setForm({ ...form, showEurEstimate: e.target.checked })}
          className="mt-0.5"
        />
        <span className="text-xs space-y-0.5">
          <strong className="block text-[#17181C] dark:text-[#F2F2F0]">
            Afficher l’équivalent indicatif en EUR (désactivé par défaut — marché 100 % MAD)
          </strong>
          <span className="text-[#5C606B] dark:text-[#9BA1AE]">
            Si décoché, seuls les montants en dirhams marocains (MAD) apparaissent sur le configurateur, le reçu et le PDF.
          </span>
        </span>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="text-xs space-y-1">
          <span>Validité devis par défaut (jours)</span>
          <input
            type="number"
            min={7}
            max={180}
            value={form.defaultValidityDays ?? 30}
            onChange={(e) =>
              setForm({ ...form, defaultValidityDays: Number(e.target.value) || 30 })
            }
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>TVA Maroc (%)</span>
          <input
            type="number"
            step="0.5"
            min={0}
            max={30}
            value={form.tvaRatePercent ?? 20}
            onChange={(e) =>
              setForm({ ...form, tvaRatePercent: Number(e.target.value) || 0 })
            }
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Retenue de garantie par défaut (%)</span>
          <input
            type="number"
            min={0}
            max={20}
            value={form.defaultRetentionPercent ?? 0}
            onChange={(e) =>
              setForm({ ...form, defaultRetentionPercent: Number(e.target.value) || 0 })
            }
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Coefficient Main-d’œuvre seule (0,30–1,00)</span>
          <input
            type="number"
            step="0.05"
            min={0.3}
            max={1}
            value={form.laborOnlyMultiplier ?? 0.55}
            onChange={(e) =>
              setForm({ ...form, laborOnlyMultiplier: Number(e.target.value) || 0.55 })
            }
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Marge de chute indicative (%)</span>
          <input
            type="number"
            min={0}
            max={30}
            value={form.defaultWasteMarginPercent ?? 10}
            onChange={(e) =>
              setForm({ ...form, defaultWasteMarginPercent: Number(e.target.value) || 0 })
            }
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
      </div>
    </div>
  );
}
