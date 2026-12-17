/**
 * The left rail of every 롯데 page under the home: 홈 · 뒤로 (one piece of art, two tap zones),
 * ♿ 배리어프리 and 음성 안내 — the home rail's four, so a visitor finds them wherever they are
 * (기획, 2026-12-03). LottePageFrame draws it for the pages inside the shared frame; the pages that
 * lay out their own artboard (건물 상세 · 소개) draw it themselves, outside whatever they scroll.
 *
 * ♿ toggles the low layout from any page (it is also the way back out of it), 음성 안내 turns voice
 * guidance on and off (LotteVoiceButton). The rail sits where the home's does, in both layouts.
 *
 * The top button is "Menu" (공통/좌측네비 10128:21400, 2026-12-16): it opens the shared 네비게이션
 * 메뉴 (NavMenu) with 롯데's rows (lotteMenu.ts), whose first row is HOME. The rail art still draws
 * 홈 · 뒤로; only its 뒤로 half shows now (.navImgBack).
 */
import { useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { NavMenu, NavMenuButton } from '@layouts/components/navMenu/NavMenu';
import { LOTTE_MENU_RED, useLotteMenuItems } from './lotteMenu';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { LotteVoiceButton } from './LotteVoiceButton';
import styles from './LotteSideRail.module.css';

interface Props {
  controller: KioskController;
  onBack: () => void;
  /** Grey out 홈/뒤로 and make them inert — see LottePageFrame's `navDisabled`. */
  disabled?: boolean;
}

export function LotteSideRail({ controller, onBack, disabled = false }: Props): JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useLotteMenuItems(controller);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  const art = lotteIconUrl('nav-left');
  /* ♿ inverts while the low layout is on — white disc, red ring and figure — as 인사동's does
     (SideRail AccessibilityIcon); rail-a11y-on is rail-a11y with its colours swapped. */
  const a11y = lotteIconUrl(lowReach ? 'rail-a11y-on' : 'rail-a11y');
  return (
    <>
      <div className={`${styles.nav} ${disabled ? styles.navOff : ''}`}>
        {art && <img src={art} alt="" className={`${styles.navImg} ${styles.navImgBack}`} draggable={false} />}
        <NavMenuButton className={styles.menuAt} onClick={() => setMenuOpen(true)} disabled={disabled} />
        <button
          type="button"
          className={`${styles.zone} ${styles.back}`}
          onClick={onBack}
          disabled={disabled}
          aria-label="뒤로"
        />
      </div>
      {/* Same art and label as the home rail's third button (LotteHome .railA11y). */}
      {a11y && (
        <button
          type="button"
          className={`${styles.btn} ${styles.a11y}`}
          onClick={toggleLowReach}
          aria-label="낮은 화면"
          aria-pressed={lowReach}
        >
          <img src={a11y} alt="" draggable={false} />
        </button>
      )}
      {/* 음성 안내 (화면정의서 2026-11-13): under ♿ as on the home rail — see lotteVoice.ts. */}
      <LotteVoiceButton className={`${styles.btn} ${styles.voice}`} />
      <NavMenu open={menuOpen} onClose={() => setMenuOpen(false)} items={menu} color={LOTTE_MENU_RED} />
    </>
  );
}
