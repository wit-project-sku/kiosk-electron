/**
 * 오산 언어선택 — Figma 7812:105893 (오산>언어선택).
 *
 * Shared header (title + Language_Content description), 현재 언어 card, then
 * the eight languages as four rows of two (KR VN / EN TH / JP RU / CN ID), the
 * bottom promo banner and the shared left nav. Positions in OsanLanguage.module.css
 * are the frame's values (1 CSS px = 1 Figma px).
 */
import type { SupportedLanguage } from '@shared/types/kiosk';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { osanIconUrl } from '@renderer/assets/icons/osan';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { pick } from '@renderer/lib/i18n';
import { tExact } from '@renderer/lib/loc';
import { OsanHeader } from './OsanHeader';
import { OsanBanner } from './OsanBanner';
import { OsanLeftNav } from './OsanLeftNav';
import { OsanPageBg } from './OsanPageBg';
import styles from './OsanLanguage.module.css';
import { FlowLanguagePicker } from '@layouts/components/language/FlowLanguagePicker';

const SECTION_LABELS = {
  now: {
    ko: '현재 언어',
    en: 'Current Language',
    ja: '現在の言語',
    zh: '当前语言',
    vi: 'Ngôn ngữ hiện tại',
    th: 'ภาษาปัจจุบัน',
    ru: 'Текущий язык',
    id: 'Bahasa saat ini',
  },
  change: {
    ko: '변경 언어',
    en: 'Change Language',
    ja: '変更する言語',
    zh: '更改语言',
    vi: 'Đổi ngôn ngữ',
    th: 'เปลี่ยนภาษา',
    ru: 'Сменить язык',
    id: 'Ubah bahasa',
  },
};

/** 현재 언어 / 변경 언어 — Localization_Osaek `Language_Now_Language` /
 *  `Language_Target_Language`, with SECTION_LABELS behind an empty cell. The
 *  sheet's en/ja/zh/ru cells are written "> Now Language"; that "> " (and a
 *  trailing " <") is button decoration, not copy. Its ja/zh cells hold English —
 *  followed as-is: the sheet is the source of truth. */
function sectionLabel(
  key: string,
  authored: Partial<Record<SupportedLanguage, string>>,
  lang: SupportedLanguage,
): string {
  const sheet = tExact(key, lang)
    .replace(/^\s*>\s*/, '')
    .replace(/\s*<\s*$/, '');
  return sheet || pick(authored, lang);
}

/**
 * Tick per state. The two existing exports are the frame's colours but carry
 * each other's names: `check.png` is the main-01 navy tick the SELECTED card
 * shows, `checked.png` the #D3DFEC one every other card shows.
 */
const TICK_SELECTED = 'check';
const TICK_IDLE = 'checked';

interface OsanLanguageProps {
  controller: KioskController;
}

export function OsanLanguage({ controller }: OsanLanguageProps): JSX.Element {
  const { navigate } = controller;
  const current = useLanguageStore((s) => s.currentLanguage);

  const goHome = (): void => navigate('home', 'Back');
  // ♿ low-reach frame (Figma 7878:44195): promo under the bar, header at 723, lists at 1423.
  const low = useAccessibilityStore((s) => s.lowReach);

  return (
    <>
      <OsanPageBg />

      {/* The screen id, not the sheet string: '언어선택' resolves its title
          (Language_Select_Language) and description (Language_Content) through
          i18n, without the sheet's "* " bullet. */}
      {low ? (
        <div style={{ position: 'absolute', top: 723, left: 0, width: 2160, height: 700 }}>
          <OsanHeader title="언어선택" onHome={goHome} />
        </div>
      ) : (
        <OsanHeader title="언어선택" onHome={goHome} />
      )}

      <FlowLanguagePicker
        kioskId={controller.kioskId}
        styles={styles}
        labels={{
          now: sectionLabel('Language_Now_Language', SECTION_LABELS.now, current),
          change: sectionLabel('Language_Target_Language', SECTION_LABELS.change, current),
        }}
        icons={{ selected: osanIconUrl(TICK_SELECTED), idle: osanIconUrl(TICK_IDLE) }}
        areaClassName={low ? styles.lowRoot : undefined}
      />

      <OsanLeftNav onHome={goHome} />

      <OsanBanner onClick={() => controller.startPhoto()} top={low ? 146 : undefined} />
    </>
  );
}
