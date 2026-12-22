/**
 * 실시간 가상 피팅 (screen `tryon`, lab only) on the touch screen: notice → outfit
 * → remote for the customer display. See shared/types/tryon.ts for the flow and
 * JejuTryOnDisplay for the other half.
 *
 * Nothing is opened or sent before 동의하고 시작하기, and leaving this screen in any
 * way (home, back, idle timeout) stops everything: see the unmount effect.
 */
import { useEffect, useMemo, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useOutfitStore } from '@renderer/store/outfitStore';
import { outfitLabel } from '@renderer/lib/outfitCategories';
import { useLang } from '@renderer/lib/i18n';
import { TRYON_OUTFIT_CODES } from '@shared/config/tryon';
import { canTakePhoto } from '@shared/types/tryon';
import { GameButton } from '../games/components/GameButton';
import { JejuPageFrame } from '../JejuPageFrame';
import { tryOnErrorText, tryOnText, type TryOnTextKey } from './tryOnText';
import { useTryOnState } from './useTryOnState';
import styles from './JejuTryOn.module.css';

const NOTICE_LINES = ['notice1', 'notice2', 'notice3', 'notice4'] as const;

export function JejuTryOn({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const text = (key: TryOnTextKey): string => tryOnText(key, lang);
  const state = useTryOnState();
  const [agreed, setAgreed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const load = useOutfitStore((s) => s.load);
  const byCategory = useOutfitStore((s) => s.byCategory);
  const outfits = useMemo(() => {
    const all = Object.values(byCategory).flat();
    // Without a public picture (offline catalogue) TryItOn cannot load the outfit.
    return TRYON_OUTFIT_CODES.flatMap((code) => all.find((o) => o.code === code && o.sourceUrl) ?? []);
  }, [byCategory]);

  useEffect(() => {
    void load().then(() => window.api.tryOn.prepare());
    return () => void window.api.tryOn.stop();
  }, [load]);

  const { phase } = state;
  const start = (code: string | null): void => {
    if (code) void window.api.tryOn.start(code);
  };
  const stop = (): void => void window.api.tryOn.stop();
  const takePhoto = (): void => void window.api.tryOn.takePhoto();
  const chooseAgain = (): void => {
    setPicked(null);
    stop();
  };

  /** The outfit cards: a choice before the start, a free switch while live. */
  const cards = (current: string | null, onPick: (code: string) => void): JSX.Element => (
    <div className={`${styles.cards} ${phase === 'live' ? styles.cardsSmall : ''}`}>
      {outfits.map((o) => (
        <button
          key={o.code}
          type="button"
          className={styles.card}
          aria-pressed={o.code === current}
          onClick={() => onPick(o.code)}
        >
          <img src={o.url} alt="" className={styles.cardImg} draggable={false} />
          <span className={styles.cardName}>{outfitLabel(o, lang)}</span>
        </button>
      ))}
    </div>
  );

  let body: JSX.Element;
  if (!agreed) {
    body = (
      <section className={styles.panel}>
        <h2 className={styles.heading}>{text('noticeTitle')}</h2>
        <ul className={styles.notice}>
          {NOTICE_LINES.map((key) => (
            <li key={key}>{text(key)}</li>
          ))}
        </ul>
        <div className={styles.actions}>
          <GameButton variant="ghost" onClick={() => controller.navigate('home', '홈')}>
            {text('decline')}
          </GameButton>
          <GameButton onClick={() => setAgreed(true)}>{text('agree')}</GameButton>
        </div>
      </section>
    );
  } else if (phase === 'idle') {
    body = (
      <section className={styles.panel}>
        <h2 className={styles.heading}>{text(outfits.length > 0 ? 'pickTitle' : 'noOutfits')}</h2>
        {cards(picked, setPicked)}
        <div className={styles.actions}>
          <GameButton disabled={picked === null} onClick={() => start(picked)} className={styles.wide}>
            {text('start')}
          </GameButton>
        </div>
      </section>
    );
  } else {
    const heading =
      phase === 'error'
        ? tryOnErrorText(state.error ?? 'failed', lang)
        : text(phase === 'ended' ? (state.endedBy === 'left' ? 'endedLeft' : 'endedTime') : phase);
    const over = phase === 'ended' || phase === 'result' || phase === 'error';
    body = (
      <section className={styles.panel}>
        {!over && phase !== 'generating' && <p className={styles.eyebrow}>{text('lookUp')}</p>}
        <h2 className={styles.heading}>{heading}</h2>

        {phase === 'connecting' && <p className={styles.sub}>{text('connectingSub')}</p>}
        {phase === 'countdown' && <p className={styles.sub}>{text('countdownSub')}</p>}
        {phase === 'generating' && <p className={styles.sub}>{text('generatingSub')}</p>}
        {(phase === 'connecting' || phase === 'generating') && <div className={styles.spinner} />}

        {phase === 'live' && (
          <>
            <p className={styles.seconds}>
              <span className={styles.sub}>{text('secondsLeft')}</span>
              <strong>{state.secondsLeft}</strong>
            </p>
            <p className={styles.sub}>{text('switchHint')}</p>
            {cards(state.outfitCode, (code) => void window.api.tryOn.switchOutfit(code))}
          </>
        )}
        {phase === 'result' && state.resultUrl && (
          <figure className={styles.result}>
            <img src={state.resultUrl} alt="" draggable={false} />
            <figcaption>{text(state.mock ? 'mock' : 'aiPhoto')}</figcaption>
          </figure>
        )}

        <div className={styles.actions}>
          {canTakePhoto(state) && (
            <GameButton onClick={takePhoto} className={styles.wide}>
              {text(phase === 'result' ? 'retake' : phase === 'error' ? 'photoOnly' : 'takePhoto')}
            </GameButton>
          )}
          {over && (
            <>
              <GameButton variant="ghost" onClick={() => start(state.outfitCode)}>
                {text('again')}
              </GameButton>
              <GameButton variant="ghost" onClick={chooseAgain}>
                {text('otherOutfit')}
              </GameButton>
            </>
          )}
          {(phase === 'connecting' || phase === 'live') && (
            <GameButton variant="ghost" onClick={chooseAgain} className={styles.wide}>
              {text('stop')}
            </GameButton>
          )}
        </div>
      </section>
    );
  }

  return (
    <JejuPageFrame
      controller={controller}
      title={text('title')}
      subtitle={text('subtitle')}
      showBanner={false}
      // The picture is already being paid for; a stray 홈 would throw it away.
      navDisabled={phase === 'countdown' || phase === 'generating'}
    >
      <div className={styles.root}>
        {body}
        {state.mock && phase !== 'result' && <p className={styles.mock}>{text('mock')}</p>}
      </div>
    </JejuPageFrame>
  );
}
