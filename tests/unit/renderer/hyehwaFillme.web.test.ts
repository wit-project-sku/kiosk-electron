import { describe, expect, it } from 'vitest';
import { LOCALIZATION_HYEHWA } from '@renderer/data/localization-hyehwa';
import { LOCALIZATION_JEJU } from '@renderer/data/localization-jeju.generated';

describe('혜화 bundled text', () => {
  const fillmeKeys = Object.keys(LOCALIZATION_JEJU).filter((key) => key.startsWith('Fillme_'));

  it('carries every FillMe row, the privacy policy included', () => {
    expect(fillmeKeys).toContain('Fillme_PrivacyPolicyContent');
    for (const key of fillmeKeys) expect(LOCALIZATION_HYEHWA[key]).toEqual(LOCALIZATION_JEJU[key]);
  });

  it('shows no other venue: 인사동 or 제주 is in no row, and an empty notice stays empty', () => {
    for (const [key, row] of Object.entries(LOCALIZATION_HYEHWA))
      expect(row.ko, key).not.toMatch(/인사동|제주|오색|롯데/);
    expect(LOCALIZATION_HYEHWA['NoticeContent']?.ko ?? '').not.toMatch(/마스코트/);
  });

  it('has no FillMe row that names 제주', () => {
    for (const key of fillmeKeys)
      expect(Object.values(LOCALIZATION_HYEHWA[key] ?? {}).join(' '), key).not.toMatch(
        /제주|jeju/i,
      );
  });
});
