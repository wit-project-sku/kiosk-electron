import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { pick, type Lang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongLanguage.module.css';
import { ModeBar } from '@layouts/components/ModeBar';
import { barrierFreeTitle } from '@layouts/components/barrierFree';
import { LanguagePicker } from '@layouts/components/language/LanguagePicker';

/** Bar 145.759 + the 573 promo = the header's new top (frame y719). */
const LOW_REACH_STYLE = {
  '--insa-mode-bar': '145.759px',
  '--insa-header-shift': 'calc(145.759px + 573px)',
} as CSSProperties;

/** Section labels — hardcoded because the sheet keys (Language_Now_Language /
 *  Language_Target_Language) hold English text in their ja/zh columns. */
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

interface InsadongLanguageProps {
  controller: KioskController;
  debug?: boolean;
}

/** 언어선택 — current language + selectable list, exact Figma 4개국어 design. */
export function InsadongLanguage({ controller }: InsadongLanguageProps): JSX.Element {
  const banner = useRotatingBanner();
  const { navigate } = controller;
  const current = useLanguageStore((s) => s.currentLanguage);
  const lowReach = useAccessibilityStore((s) => s.lowReach);

  const goHome = (): void => navigate('home', 'Back');

  // Selecting a language stays on this page (the selection + current card update live).

  return (
    <div
      className={lowReach ? styles.lowRoot : undefined}
      style={lowReach ? LOW_REACH_STYLE : undefined}
    >
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      {lowReach && <ModeBar title={barrierFreeTitle(current as Lang)} />}

      <InsadongHeader title={t('Language_Select_Language', current)} onHome={goHome} />

      <LanguagePicker
        kioskId={controller.kioskId}
        labels={{
          now: pick(SECTION_LABELS.now, current),
          change: pick(SECTION_LABELS.change, current),
        }}
        icons={{ selected: iconUrl('checked'), idle: iconUrl('check') }}
        // [인사동] main 02 (7519:74544), not the theme's --kiosk-secondary.
        selectedTint="#ffe6e6"
        shift="var(--insa-header-shift, 0px)"
      />

      <InsadongLeftNav onHome={goHome} />

      {banner && (
        <button
          type="button"
          className={`${styles.banner} ${lowReach ? styles.bannerLow : ''}`}
          onClick={() => controller.startPhoto()}
          aria-label="가상 한복 체험"
        >
          <img src={banner} alt="" draggable={false} />
        </button>
      )}
    </div>
  );
}
