import type { CSSProperties } from 'react';
import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { KioskArtboard } from '../components/KioskScreenImage';
import { CourseBuilder } from '../components/course/CourseBuilder';
import { CourseResult } from '../components/course/CourseResult';
import { DonationView } from '../components/DonationView';
import { HyehwaAbout } from './HyehwaAbout';
import { HyehwaDetail } from './HyehwaDetail';
import { HyehwaFillme } from './HyehwaFillme';
import { HyehwaHome } from './HyehwaHome';
import { HyehwaLanguage } from './HyehwaLanguage';
import { HyehwaListScreen } from './HyehwaListScreen';
import { HyehwaSearch } from './HyehwaSearch';
import { HyehwaStories } from './HyehwaStories';
import { HyehwaTaxfree } from './HyehwaTaxfree';
import { HYEHWA_COURSE } from './hyehwaCourse';
import { isHyehwaList } from './hyehwaShops';

const ON_SHOW: CSSProperties = { position: 'absolute', inset: 0 };
const WAITING: CSSProperties = {
  position: 'absolute',
  width: 0,
  height: 0,
  overflow: 'hidden',
  pointerEvents: 'none',
};

/**
 * 혜화 (W015) screen router. The home, 언어선택, the lists (HYEHWA_LISTS), 여기는 혜화, 뭐하지,
 * 검색, 기부, 오늘의 사연, TAX-FREE, their 상세 and FillMe exist until the 시안 arrives, so every other screen id
 * draws the home — a kiosk must never dead-end on a screen it cannot draw.
 */
export function HyehwaKiosk(): JSX.Element {
  const controller = useKioskController();
  useWeatherSync();
  const taxfree = controller.screen === 'taxfree';

  return (
    <KioskArtboard>
      {controller.screen === 'fillme' ? (
        <HyehwaFillme controller={controller} />
      ) : controller.screen === 'language' ? (
        <HyehwaLanguage controller={controller} />
      ) : isHyehwaList(controller.screen) ? (
        <HyehwaListScreen
          key={controller.screen}
          screen={controller.screen}
          controller={controller}
        />
      ) : controller.screen === 'search' ? (
        <HyehwaSearch controller={controller} />
      ) : controller.screen === 'stories' ? (
        <HyehwaStories controller={controller} />
      ) : controller.screen === 'donation' ? (
        <DonationView controller={controller} />
      ) : controller.screen === 'about' ? (
        <HyehwaAbout controller={controller} />
      ) : controller.screen === 'ai_search' ? (
        <CourseBuilder controller={controller} site={HYEHWA_COURSE} />
      ) : controller.screen === 'ai_result' ? (
        <CourseResult controller={controller} site={HYEHWA_COURSE} />
      ) : controller.screen === 'detail' || controller.screen === 'ai_detail' ? (
        <HyehwaDetail controller={controller} />
      ) : taxfree ? null : (
        <HyehwaHome controller={controller} />
      )}

      {/* Mounted from the start, so its webview has loaded by the first visit. Collapsed rather than
          hidden: a <webview> paints through its parent's CSS visibility. */}
      <div style={taxfree ? ON_SHOW : WAITING} aria-hidden={!taxfree}>
        <HyehwaTaxfree controller={controller} active={taxfree} />
      </div>
    </KioskArtboard>
  );
}
