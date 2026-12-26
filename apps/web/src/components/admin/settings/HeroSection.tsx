import { Plus, Trash2 } from 'lucide-react';
import type { FaqItem, PublicSettings } from '../../../../../../packages/shared/types.ts';

interface HeroSectionProps {
  form: PublicSettings;
  setForm: (next: PublicSettings) => void;
  faqItems: FaqItem[];
  onAddFaq: () => void;
  onUpdateFaq: (index: number, field: keyof FaqItem, value: string) => void;
  onRemoveFaq: (index: number) => void;
  inputClass: string;
}

export function HeroSection({
  form,
  setForm,
  faqItems,
  onAddFaq,
  onUpdateFaq,
  onRemoveFaq,
  inputClass,
}: HeroSectionProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="sm:col-span-2 text-xs space-y-1">
          <span>Image principale Hero (URL https:// ou /images/…)</span>
          <input
            value={form.heroImageUrl ?? ''}
            onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
            className={`${inputClass} font-mono-tabular`}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Titre Hero FR (laisser vide = texte par défaut)</span>
          <input
            value={form.heroTitleFr ?? ''}
            onChange={(e) => setForm({ ...form, heroTitleFr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Titre Hero AR</span>
          <input
            dir="rtl"
            value={form.heroTitleAr ?? ''}
            onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Sous-titre Hero FR</span>
          <textarea
            rows={2}
            value={form.heroSubtitleFr ?? ''}
            onChange={(e) => setForm({ ...form, heroSubtitleFr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Sous-titre Hero AR</span>
          <textarea
            rows={2}
            dir="rtl"
            value={form.heroSubtitleAr ?? ''}
            onChange={(e) => setForm({ ...form, heroSubtitleAr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Bouton principal FR</span>
          <input
            value={form.heroCtaPrimaryFr ?? ''}
            onChange={(e) => setForm({ ...form, heroCtaPrimaryFr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Bouton principal AR</span>
          <input
            dir="rtl"
            value={form.heroCtaPrimaryAr ?? ''}
            onChange={(e) => setForm({ ...form, heroCtaPrimaryAr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Bouton secondaire FR</span>
          <input
            value={form.heroCtaSecondaryFr ?? ''}
            onChange={(e) => setForm({ ...form, heroCtaSecondaryFr: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="text-xs space-y-1">
          <span>Bouton secondaire AR</span>
          <input
            dir="rtl"
            value={form.heroCtaSecondaryAr ?? ''}
            onChange={(e) => setForm({ ...form, heroCtaSecondaryAr: e.target.value })}
            className={inputClass}
          />
        </label>
      </div>

      <div className="pt-4 border-t border-[#E5E2DC] dark:border-[#232834] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">FAQ de la page d’accueil</h3>
            <p className="text-[11px] text-[#5C606B] dark:text-[#9BA1AE]">
              Laissez vide pour afficher la FAQ standard. Renseignez FR & AR pour chaque question ajoutée.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddFaq}
            disabled={faqItems.length >= 12}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E5E2DC] dark:border-[#232834] hover:border-[#9C5B25] disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ajouter</span>
          </button>
        </div>
        {faqItems.map((item, idx) => (
          <div
            key={idx}
            className="p-4 rounded-lg border border-[#E5E2DC] dark:border-[#232834] space-y-3 bg-[#F8F7F4]/50 dark:bg-[#0C0E12]/50"
          >
            <div className="flex justify-between items-center text-xs font-medium">
              <span>Question {idx + 1}</span>
              <button
                type="button"
                onClick={() => onRemoveFaq(idx)}
                className="text-[var(--md-error)] hover:underline inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Supprimer</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                placeholder="Question FR"
                value={item.qFr}
                onChange={(e) => onUpdateFaq(idx, 'qFr', e.target.value)}
                className={inputClass}
              />
              <input
                dir="rtl"
                placeholder="السؤال AR"
                value={item.qAr}
                onChange={(e) => onUpdateFaq(idx, 'qAr', e.target.value)}
                className={inputClass}
              />
              <textarea
                rows={2}
                placeholder="Réponse FR"
                value={item.aFr}
                onChange={(e) => onUpdateFaq(idx, 'aFr', e.target.value)}
                className={inputClass}
              />
              <textarea
                rows={2}
                dir="rtl"
                placeholder="الإجابة AR"
                value={item.aAr}
                onChange={(e) => onUpdateFaq(idx, 'aAr', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
