import { useEffect, type CSSProperties } from 'react';
import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { KioskArtboard } from '../components/KioskScreenImage';
import { CourseBuilder } from '../components/course/CourseBuilder';
import { CourseResult } from '../components/course/CourseResult';
import { DonationView } from '../components/DonationView';
import { HyehwaAbout } from './HyehwaAbout';
import { HyehwaDetail } from './HyehwaDetail';
import { HyehwaEvents } from './HyehwaEvents';
import { HyehwaFillme } from './HyehwaFillme';
import { HyehwaHome } from './HyehwaHome';
import { HyehwaLanguage } from './HyehwaLanguage';
import { HyehwaListScreen } from './HyehwaListScreen';
import { HyehwaMarket } from './HyehwaMarket';
import { HyehwaPick } from './HyehwaPick';
import { HyehwaSearch } from './HyehwaSearch';
import { HyehwaStories } from './HyehwaStories';
import { HyehwaTaxfree } from './HyehwaTaxfree';
import { HyehwaTransport } from './HyehwaTransport';
import { HYEHWA_COURSE } from './hyehwaCourse';
import { isHyehwaList } from './hyehwaShops';
import { PhotoWorkflow } from '../photo/PhotoWorkflow';
import { WarmLayer } from '@layouts/components/web/WarmLayer';
import { SiteMenuProvider } from '@layouts/components/navMenu/siteMenu';
import { useHyehwaMenuItems } from './hyehwaMenu';
import { usePickStore } from './hyehwaPicks';

/** The shared photo flow in 혜화's colours (PhotoWorkflow, RichHanbokSelect, CamPopup). */
const PHOTO_THEME = {
  display: 'contents',
  '--photo-accent': 'var(--kiosk-primary)',
  '--photo-pale': 'var(--kiosk-secondary)',
  '--cam-band': 'var(--kiosk-primary)',
} as CSSProperties;

/**
 * 혜화 (W015) screen router. The home, 언어선택, the lists (HYEHWA_LISTS), 꿀Pick, 여기는 혜화, 뭐하지,
 * 검색, 기부, 오늘의 사연, 혜화 이벤트, 교통안내, 위드마켓, TAX-FREE, the AR photo, their 상세 and FillMe exist until the 시안 arrives, so every other screen id
 * draws the home — a kiosk must never dead-end on a screen it cannot draw.
 */
export function HyehwaKiosk(): JSX.Element {
  const controller = useKioskController();
  useWeatherSync();
  const { photoActive } = controller;
  const taxfree = !photoActive && controller.screen === 'taxfree';
  const market = !photoActive && controller.screen === 'market';
  const menuItems = useHyehwaMenuItems(controller);

  // The next visitor gets ten other places.
  const forgetPicks = usePickStore((s) => s.forget);
  useEffect(() => {
    if (controller.screen === 'home') forgetPicks();
  }, [controller.screen, forgetPicks]);

  return (
    <SiteMenuProvider menu={{ items: menuItems }}>
      <KioskArtboard>
        {photoActive ? (
          <div style={PHOTO_THEME}>
            <PhotoWorkflow />
          </div>
        ) : controller.screen === 'fillme' ? (
          <HyehwaFillme controller={controller} />
        ) : controller.screen === 'language' ? (
          <HyehwaLanguage controller={controller} />
        ) : controller.screen === 'eat' ? (
          <HyehwaPick controller={controller} />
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
        ) : controller.screen === 'events' ? (
          <HyehwaEvents controller={controller} />
        ) : controller.screen === 'transport' ? (
          <HyehwaTransport controller={controller} />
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
        ) : taxfree || market ? null : (
          <HyehwaHome controller={controller} />
        )}

        <WarmLayer active={market}>
          <HyehwaMarket controller={controller} />
        </WarmLayer>
        <WarmLayer active={taxfree}>
          <HyehwaTaxfree controller={controller} active={taxfree} />
        </WarmLayer>
      </KioskArtboard>
    </SiteMenuProvider>
  );
}
