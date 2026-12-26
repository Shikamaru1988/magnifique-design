import type { PublicSettings } from '../../../../../../packages/shared/types.ts';

interface SectionProps {
  form: PublicSettings;
  setForm: (next: PublicSettings) => void;
  inputClass: string;
}

export function ContactSection({ form, setForm, inputClass }: SectionProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label className="text-xs space-y-1">
        <span>Ville / Zone d’intervention</span>
        <input
          required
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Email de contact</span>
        <input
          required
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Téléphone principal (+212 / 06…)</span>
        <input
          required
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>WhatsApp Business</span>
        <input
          value={form.whatsapp}
          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
          className={`${inputClass} font-mono-tabular`}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Adresse complète FR</span>
        <input
          value={form.addressFr ?? ''}
          onChange={(e) => setForm({ ...form, addressFr: e.target.value })}
          placeholder="Boulevard..., Oujda, Maroc"
          className={inputClass}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Adresse complète AR</span>
        <input
          dir="rtl"
          value={form.addressAr ?? ''}
          onChange={(e) => setForm({ ...form, addressAr: e.target.value })}
          placeholder="العنوان الكامل"
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Horaires FR</span>
        <input
          value={form.hoursFr ?? ''}
          onChange={(e) => setForm({ ...form, hoursFr: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Horaires AR</span>
        <input
          dir="rtl"
          value={form.hoursAr ?? ''}
          onChange={(e) => setForm({ ...form, hoursAr: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>Instagram (https://…)</span>
        <input
          value={form.instagramUrl ?? ''}
          onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
          placeholder="https://instagram.com/..."
          className={inputClass}
        />
      </label>
      <label className="text-xs space-y-1">
        <span>LinkedIn (https://…)</span>
        <input
          value={form.linkedinUrl ?? ''}
          onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
          placeholder="https://linkedin.com/company/..."
          className={inputClass}
        />
      </label>
      <label className="sm:col-span-2 text-xs space-y-1">
        <span>Facebook (https://…)</span>
        <input
          value={form.facebookUrl ?? ''}
          onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
          placeholder="https://facebook.com/..."
          className={inputClass}
        />
      </label>
    </div>
  );
}
