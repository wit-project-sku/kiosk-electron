import type { OnAirScene } from '@shared/types/onAirTest';
import type { KioskId } from '@shared/types/kiosk';
import { CelebrateScene } from './CelebrateScene';
import { ConfessionScene } from './ConfessionScene';

export const SCENE_NAMES: Record<OnAirScene, string> = {
  celebrate1: '축하 사연 1',
  celebrate2: '축하 사연 2',
  celebrate3: '축하 사연 3',
  confession: '고백 타임',
};

export function Scene({
  scene,
  kioskId,
  taps = 0,
  onHeart = () => undefined,
}: {
  scene: OnAirScene;
  kioskId: KioskId;
  taps?: number;
  onHeart?: () => void;
}): JSX.Element {
  return scene === 'confession' ? (
    <ConfessionScene kioskId={kioskId} taps={taps} onHeart={onHeart} />
  ) : (
    <CelebrateScene variant={scene} />
  );
}
