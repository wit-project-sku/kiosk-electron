/**
 * The content display during the On Air test: the choice of scenes, then the one chosen. Every scene
 * keeps its design; its header (the top 300) is the way back to the choice.
 */
import '@fontsource/pretendard/400.css';
import '@fontsource/pretendard/500.css';
import '@fontsource/pretendard/600.css';
import '@fontsource/pretendard/700.css';
import '@fontsource/pretendard/800.css';
import { ON_AIR_SCENES, type OnAirState } from '@shared/types/onAirTest';
import type { KioskId } from '@shared/types/kiosk';
import { Scene, SCENE_NAMES } from './scenes';
import { onAirAct } from './useOnAirState';
import styles from './OnAirDisplay.module.css';

export function OnAirDisplay({
  state,
  kioskId,
}: {
  state: OnAirState;
  kioskId: KioskId;
}): JSX.Element {
  if (state.scene) {
    return (
      <>
        <Scene
          key={state.scene}
          scene={state.scene}
          kioskId={kioskId}
          taps={state.hearts}
          onHeart={() => onAirAct({ type: 'heart' })}
        />
        <button
          type="button"
          className={styles.back}
          aria-label="화면 선택으로"
          onClick={() => onAirAct({ type: 'scene', scene: null })}
        />
      </>
    );
  }
  return (
    <div className={styles.root}>
      <h1 className={styles.title}>방송 화면을 선택해 주세요</h1>
      <div className={styles.grid}>
        {ON_AIR_SCENES.map((scene) => (
          <button
            key={scene}
            type="button"
            className={styles.choice}
            aria-label={SCENE_NAMES[scene]}
            onClick={() => onAirAct({ type: 'scene', scene })}
          >
            <span className={styles.preview} aria-hidden="true">
              <span className={styles.artboard}>
                <Scene scene={scene} kioskId={kioskId} />
              </span>
            </span>
            <span className={styles.name}>{SCENE_NAMES[scene]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
