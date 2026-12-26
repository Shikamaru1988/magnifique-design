import { describe, expect, it } from 'vitest';
import { ar } from '../packages/shared/i18n/ar.ts';
import { fr } from '../packages/shared/i18n/fr.ts';
import { formatCurrency, pickLocalized, translate } from '../packages/shared/i18n/index.ts';

describe('Bilingual i18n dictionary parity (FR / AR)', () => {
  it('has identical keys between French and Arabic dictionaries with non-empty strings', () => {
    const frKeys = Object.keys(fr).sort();
    const arKeys = Object.keys(ar).sort();
    expect(arKeys).toEqual(frKeys);

    for (const key of frKeys) {
      const frVal = fr[key as keyof typeof fr];
      const arVal = ar[key as keyof typeof ar];
      expect(frVal.trim().length).toBeGreaterThan(0);
      expect(arVal.trim().length).toBeGreaterThan(0);
    }
  });

  it('resolves translations and localized fields cleanly without leaking fallback keys', () => {
    expect(translate('fr', 'brand.name')).toBe('MAGNIFIQUE DESIGN');
    expect(translate('ar', 'nav.cta')).toContain('عرض');
    expect(pickLocalized('fr', 'Bonjour', 'مرحبا')).toBe('Bonjour');
    expect(pickLocalized('ar', 'Bonjour', 'مرحبا')).toBe('مرحبا');
    expect(formatCurrency(12500, 'MAD', 'fr')).toContain('12');
    expect(formatCurrency(12500, 'EUR', 'fr')).toContain('€');
  });
});
