import type { PublicSettings } from '../../../../../../packages/shared/types.ts';

interface SectionProps {
  form: PublicSettings;
  setForm: (next: PublicSettings) => void;
  inputClass: string;
}

export function IdentitySection({ form, setForm, inputClass }: SectionProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label className="text-xs space-y-1">
        <span>Nom de la marque</span>
        <input
          required
          value={form.brandName}
          onChange={(e) => setForm({ ...form, brandName: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Dirigeant / Gérant</span>
        <input
          required
          value={form.founderName}
          onChange={(e) => setForm({ ...form, founderName: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Slogan FR</span>
        <input
          required
          value={form.taglineFr}
          onChange={(e) => setForm({ ...form, taglineFr: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Slogan AR</span>
        <input
          required
          dir="rtl"
          value={form.taglineAr}
          onChange={(e) => setForm({ ...form, taglineAr: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Couleur d’accent (#HEX)</span>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Sélecteur couleur d’accent"
            value={/^#[0-9a-fA-F]{6}$/.test(form.accentColor) ? form.accentColor : '#9C5B25'}
            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
            className="h-9 w-11 rounded border border-[#E5E2DC] dark:border-[#232834] cursor-pointer"
          />
          <input
            value={form.accentColor}
            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
            className={`${inputClass} font-mono-tabular`}
          />
        </div>
      </label>
      <label className="text-xs space-y-1">
        <span>URL du logo (optionnel)</span>
        <input
          value={form.logoUrl ?? ''}
          onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
          placeholder="/brand/logo.svg ou https://..."
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Image de partage social (OG Image)</span>
        <input
          value={form.ogImageUrl ?? ''}
          onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
          placeholder="/brand/og-card.svg"
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>ICE (Maroc)</span>
        <input
          value={form.ice}
          onChange={(e) => setForm({ ...form, ice: e.target.value })}
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>RC (Registre du Commerce)</span>
        <input
          value={form.rc}
          onChange={(e) => setForm({ ...form, rc: e.target.value })}
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>IF (Identifiant Fiscal)</span>
        <input
          value={form.taxId ?? ''}
          onChange={(e) => setForm({ ...form, taxId: e.target.value })}
          placeholder="À renseigner"
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Taxe professionnelle / Patente</span>
        <input
          value={form.patente ?? ''}
          onChange={(e) => setForm({ ...form, patente: e.target.value })}
          placeholder="À renseigner"
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Assurance décennale (si applicable)</span>
        <input
          value={form.decennale ?? ''}
          onChange={(e) => setForm({ ...form, decennale: e.target.value })}
          placeholder="N° police / assureur"
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
    </div>
  );
}
