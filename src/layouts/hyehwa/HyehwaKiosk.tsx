import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { KioskArtboard } from '../components/KioskScreenImage';
import { HyehwaFillme } from './HyehwaFillme';
import { HyehwaHome } from './HyehwaHome';
import { HyehwaLanguage } from './HyehwaLanguage';

/**
 * 혜화 (W015) screen router. Only the home, 언어선택 and FillMe exist until the 시안 arrives, so every
 * other screen id draws the home — a kiosk must never dead-end on a screen it cannot draw.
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
      ) : (
        <HyehwaHome controller={controller} />
      )}
    </KioskArtboard>
  );
}
