import { useKioskController } from '@renderer/hooks/useKioskController';
import { useWeatherSync } from '@renderer/hooks/useWeatherSync';
import { KioskArtboard } from '../components/KioskScreenImage';
import { HyehwaHome } from './HyehwaHome';

/**
 * 혜화 (W015) screen router. Only the home exists until the 시안 arrives, so every
 * screen id draws it — a kiosk must never dead-end on a screen it cannot draw.
 */
export function HyehwaKiosk(): JSX.Element {
  const controller = useKioskController();
  useWeatherSync();

  return (
    <KioskArtboard>
      <HyehwaHome controller={controller} />
    </KioskArtboard>
  );
}
