import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { KioskArtboard } from '../components/KioskScreenImage';
import { CourseBuilder } from '../components/course/CourseBuilder';
import { CourseResult } from '../components/course/CourseResult';
import { HyehwaAbout } from './HyehwaAbout';
import { HyehwaDetail } from './HyehwaDetail';
import { HyehwaFillme } from './HyehwaFillme';
import { HyehwaHome } from './HyehwaHome';
import { HyehwaLanguage } from './HyehwaLanguage';
import { HyehwaListScreen } from './HyehwaListScreen';
import { HYEHWA_COURSE } from './hyehwaCourse';
import { isHyehwaList } from './hyehwaShops';

/**
 * 혜화 (W015) screen router. The home, 언어선택, the lists (HYEHWA_LISTS), 여기는 혜화, 뭐하지,
 * their 상세 and FillMe exist until the 시안 arrives, so every other screen id draws the home — a kiosk must never dead-end on a screen it cannot draw.
 */
export function HyehwaKiosk(): JSX.Element {
  const controller = useKioskController();
  useWeatherSync();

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
      ) : controller.screen === 'about' ? (
        <HyehwaAbout controller={controller} />
      ) : controller.screen === 'ai_search' ? (
        <CourseBuilder controller={controller} site={HYEHWA_COURSE} />
      ) : controller.screen === 'ai_result' ? (
        <CourseResult controller={controller} site={HYEHWA_COURSE} />
      ) : controller.screen === 'detail' || controller.screen === 'ai_detail' ? (
        <HyehwaDetail controller={controller} />
      ) : (
        <HyehwaHome controller={controller} />
      )}
    </KioskArtboard>
  );
}
