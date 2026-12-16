import { describe, expect, it } from 'vitest';
import { LOCALIZATION_HYEHWA } from '@renderer/data/localization-hyehwa';
import { LOCALIZATION_JEJU } from '@renderer/data/localization-jeju.generated';

describe('혜화 bundled text', () => {
  const fillmeKeys = Object.keys(LOCALIZATION_JEJU).filter((key) => key.startsWith('Fillme_'));

  it('carries every FillMe row, the privacy policy included', () => {
    expect(fillmeKeys).toContain('Fillme_PrivacyPolicyContent');
    for (const key of fillmeKeys) expect(LOCALIZATION_HYEHWA[key]).toEqual(LOCALIZATION_JEJU[key]);
  });

  it('has no FillMe row that names 제주', () => {
    for (const key of fillmeKeys)
      expect(Object.values(LOCALIZATION_HYEHWA[key] ?? {}).join(' '), key).not.toMatch(
        /제주|jeju/i,
      );
  });
});
