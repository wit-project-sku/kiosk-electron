/**
 * 고백 타임 (Figma 10595:66838), and the hearts that rise when the middle image is touched
 * (10611:125 on the first tap, 10611:168 on the second, and so on in turn). The names, the queue and
 * the clock are the design's samples; only the QR is real.
 */
import { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { KioskId } from '@shared/types/kiosk';
import { storySubmitLink } from '@layouts/components/stories/storyLink';
import { LOTTE_QR } from '../LotteQr';
import { onAirUrl } from './onAirAssets';
import { HeartRise, useHeartBursts } from './HeartRise';
import styles from './ConfessionScene.module.css';

const RINGS = [
  { name: 'ring1570', left: 286, top: 1631 },
  { name: 'ring1194', left: 474, top: 1819 },
  { name: 'ring886', left: 628, top: 1973 },
];
const BARS = [
  { name: 'bar1', left: 88 },
  { name: 'bar2', left: 758.75 },
  { name: 'bar3', left: 1429.5 },
];

export function ConfessionScene({
  kioskId,
  taps,
  onHeart,
}: {
  kioskId: KioskId;
  taps: number;
  onHeart: () => void;
}): JSX.Element {
  const { bursts, finish } = useHeartBursts(taps);
  const middle = useRef<HTMLButtonElement>(null);
  const link = storySubmitLink(kioskId);
  /** Animation 2 opens the hands: its frame shows the heart alone. */
  const open = bursts.at(-1)?.kind === 2;

  const touch = (): void => {
    middle.current?.animate(
      [
        { transform: 'none' },
        { transform: 'scale(0.94)' },
        { transform: 'scale(1.03)' },
        { transform: 'none' },
      ],
      { duration: 420, easing: 'ease-out' },
    );
    onHeart();
  };

  return (
    <div className={styles.root}>
      <img src={onAirUrl('on-air')} alt="ON AIR" className={styles.onAir} draggable={false} />
      <p className={styles.page}>2/3</p>
      <p className={styles.title}>고백 타임</p>
      <p className={styles.leftLabel}>남은 방송 시간</p>
      <p className={styles.leftTime}>01:24</p>
      {BARS.map((b) => (
        <img key={b.name} src={onAirUrl(b.name)} alt="" style={{ left: b.left, top: 790.2 }} />
      ))}

      <img src={onAirUrl('check')} alt="" className={styles.check} draggable={false} />
      <p className={styles.past}>별빛고양이 님이 팀장님에게</p>
      <div className={styles.strip} />
      <img src={onAirUrl('mark')} alt="" className={styles.mark} draggable={false} />
      <p className={styles.current}>은하늘님이 같은 반 친구에게</p>
      <p className={styles.next} style={{ left: 88 }}>
        03.
      </p>
      <p className={styles.next} style={{ left: 185 }}>
        포도알님이 엄마에게
      </p>

      <div className={styles.glow}>
        <img src={onAirUrl('glow')} alt="" draggable={false} />
      </div>
      {RINGS.map((r) => (
        <img key={r.name} src={onAirUrl(r.name)} alt="" style={{ left: r.left, top: r.top }} />
      ))}

      <HeartRise bursts={bursts} finish={finish} />

      <button
        ref={middle}
        type="button"
        className={styles.middle}
        onClick={touch}
        aria-label="마음 전하기"
      >
        <img src={onAirUrl('hands')} alt="" data-shown={!open} draggable={false} />
        <img src={onAirUrl('heart')} alt="" data-shown={open} draggable={false} />
      </button>
      <p className={styles.cta}>마음 전하기</p>
      <p className={styles.hint} style={{ top: 3381 }}>
        하트를 눌러 따뜻한 마음을 전해요.
      </p>
      <p className={styles.hint} style={{ top: 3453 }}>
        Show some love!
      </p>

      {link && (
        <>
          {taps > 0 && (
            <>
              <p className={styles.qrText}>사연도 보내고 다시보기도 할 수 있어요!</p>
              <img src={onAirUrl('arrow')} alt="" className={styles.arrow} draggable={false} />
            </>
          )}
          <div className={styles.qr}>
            <QRCodeSVG value={link} {...LOTTE_QR} style={{ width: '100%', height: '100%' }} />
          </div>
        </>
      )}
    </div>
  );
}
