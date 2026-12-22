/**
 * 화성휴게소 언어선택 — Figma 7904:105945.
 *
 * Shared header (title + Language_Content description), 현재 언어 card, then
 * the eight languages as four rows of two (KR VN / EN TH / JP RU / CN ID), the
 * bottom promo banner and the shared left nav. Positions in
 * HwaseongLanguage.module.css are the frame's values (1 CSS px = 1 Figma px).
 *
 * The frame's bottom banner is a 제주 placeholder (#제주도 #혼저옵서예); the page
 * keeps HwaseongBanner, which shows the live 화성 banner.
 */
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { hwaseongIconUrl } from '@renderer/assets/icons/hwaseong';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { HwaseongHeader } from './HwaseongHeader';
import { HwaseongBanner } from './HwaseongBanner';
import { HwaseongLeftNav } from './HwaseongLeftNav';
import { HwaseongPageBg } from './HwaseongPageBg';
import styles from './HwaseongLanguage.module.css';
import { FlowLanguagePicker } from '@layouts/components/language/FlowLanguagePicker';

/** Strip a leading "* " marker the sheet prefixes some labels with. */
const clean = (s: string): string => s.replace(/^\s*\*\s*/, '');

interface Props {
  controller: KioskController;
}

export function HwaseongLanguage({ controller }: Props): JSX.Element {
  const lang = useLang();

  const goHome = (): void => controller.navigate('home', 'Back');
  // ♿ (Figma 7904:105977): promo under the mode bar, header at 723, lists at 1423.
  const low = useAccessibilityStore((s) => s.lowReach);

  return (
    <div className={styles.root}>
      <HwaseongPageBg />

      {low ? (
        <div style={{ position: 'absolute', top: 723, left: 0, width: 2160, height: 700 }}>
          <HwaseongHeader controller={controller} title="언어선택" />
        </div>
      ) : (
        <HwaseongHeader controller={controller} title="언어선택" />
      )}

      <FlowLanguagePicker
        kioskId={controller.kioskId}
        styles={styles}
        labels={{
          now: clean(t('Language_Now_Language', lang)),
          change: clean(t('Language_Target_Language', lang)),
        }}
        icons={{
          selected: hwaseongIconUrl('lang-check-on'),
          idle: hwaseongIconUrl('lang-check-off'),
        }}
        areaClassName={low ? styles.lowRoot : undefined}
      />

      <HwaseongLeftNav onHome={goHome} />

      <HwaseongBanner onClick={() => controller.startPhoto()} top={low ? 146 : undefined} />
    </div>
  );
}
