/**
 * 오늘의 사연 메인 화면 (평상시) — Figma 10773:7687. Test only: 롯데 on a stage build, sample content;
 * the clock and the QR are real. LotteKiosk shows it in LotteStories' place, which it opens with
 * '사연 목록' and leaves as it was.
 *
 * The frame has no way out, so '홈' and '사연 목록' are added in the gap under its header. 알림 받기,
 * the hearts and 다시보기 are drawn but do nothing: the server has no data for them.
 */
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { storySubmitLink } from '@layouts/components/stories/storyLink';
import { useNow } from '@layouts/components/useNow';
import { LotteStories } from '../LotteStories';
import { lotteSite } from '../lotteSample';
import s from './LotteStoryHome.module.css';

const modules = import.meta.glob('../../../renderer/src/assets/story-home/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const urls = new Map(
  Object.entries(modules).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]),
);

const UPCOMING = [
  { text: '별빛고양이 님이 팀장님에게', emoji: '🐾', dot: 'dot1', row: 'row', num: 'num' },
  { text: '은하수 님이 선생님에게', emoji: '✨', dot: 'dot2', row: 'row', num: 'num' },
  { text: '포도알 님이 엄마에게', emoji: '🍇', dot: 'dot3', row: 'row3', num: 'num3' },
] as const;
const RANKING = ['🥇1위  별빛고양이', '🥈2위  퇴근하고싶다', '🥉3위  포도알'] as const;
const REPLAYS = ['별빛고양이 님', '은하수 님', '포도알 님'] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const pad = (n: number): string => String(n).padStart(2, '0');
const clock = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}(${WEEKDAYS[d.getDay()]})  ㅣ  ` +
  `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** One exported layer at its own size. */
function Art({ name, className }: { name: string; className?: string }): JSX.Element {
  return (
    <img src={urls.get(name)} alt="" draggable={false} className={`${s.art} ${className ?? ''}`} />
  );
}

export function LotteStoryHome({ controller }: { controller: KioskController }): JSX.Element {
  // ♿ has no layout here, so it starts on the list, which has one.
  const [list, setList] = useState(() => useAccessibilityStore.getState().lowReach);
  const now = useNow();
  if (list) return <LotteStories controller={controller} />;

  const link = storySubmitLink(controller.kioskId);
  return (
    <div className={s.root}>
      <div className={s.top}>
        <span className={s.brand}>
          <Art name="pin" />
          {lotteSite(controller.kioskId).short}
        </span>
        <span className={s.clock}>{clock(now)}</span>
      </div>
      <div className={s.nav}>
        {/* The keypad's home key presses the button with this label. */}
        <button type="button" aria-label="홈" onClick={() => controller.navigate('home', '홈')}>
          ‹ 홈
        </button>
        <button type="button" onClick={() => setList(true)}>
          사연 목록 ›
        </button>
      </div>

      <section className={`${s.section} ${s.onAir}`}>
        <Art name="onair-card" />
        <p className={s.eyebrow}>위드 On Air</p>
        <h2 className={s.title}>당신의 이야기가 여기서 방송돼요</h2>
        <p className={s.sub}>매일 12:30 · 18:30 | WITS 앱으로 참여</p>
        <Art name="microphone" className={s.mic} />
      </section>

      <section className={`${s.section} ${s.theme}`}>
        <Art name="theme-shadow" className={s.shadow} />
        <Art name="theme-card" className={s.card} />
        <p className={s.eyebrow}>오늘의 코너 · 화요일</p>
        <h2 className={s.title}>오늘은 고백타임</h2>
        <p className={s.sub}>고마운 사람에게 못 한 말을 전하는 날</p>
        <Art name="letter" className={s.letter} />
      </section>

      <section className={`${s.section} ${s.upcoming}`}>
        <h3 className={s.heading}>오늘 18:30 방송 예정 · 3편</h3>
        <Art name="line" className={s.line} />
        {UPCOMING.map((st, i) => (
          <div key={st.num + st.dot} className={s.row} style={{ top: 117 + i * 208 }}>
            <Art name={st.dot} className={s.dot} />
            <Art name="row-shadow" className={s.rowShadow} />
            <Art name={st.row} className={s.rowCard} />
            <Art name={st.num} className={s.numBox} />
            <span className={s.num}>{pad(i + 1)}</span>
            <span className={s.rowText}>
              {st.text} <span className={s.emoji}>{st.emoji}</span>
            </span>
            {i === 0 ? (
              <>
                <Art name="alarm" className={s.alarm} />
                <span className={s.alarmText}>알림 받기</span>
              </>
            ) : (
              <Art name="heart" className={s.heart} />
            )}
          </div>
        ))}
      </section>

      <section className={`${s.section} ${s.ranking}`}>
        <h3 className={s.heading}>이번 달 인기 사연 · 1월 순위</h3>
        <span className={s.note}>방송 횟수 · 받은 하트 기준</span>
        {RANKING.map((text, i) => (
          <div key={text} className={s.rank} style={{ left: i * 676 }}>
            <Art name="rank-shadow" className={s.shadow} />
            <Art name="rank" className={s.card} />
            <span className={s.rankText}>{text}</span>
          </div>
        ))}
      </section>

      <section className={`${s.section} ${s.replays}`}>
        <h3 className={s.replayHeading}>어제 방송 다시보기</h3>
        <span className={s.note}>1.12 화 · 일상공유</span>
        {REPLAYS.map((name, i) => (
          <div key={name} className={s.replay} style={{ left: i * 676 }}>
            <Art name={`replay${i + 1}`} />
            <Art name="play-disc" className={s.disc} />
            <Art name="play" className={s.play} />
            <span className={s.thumb}>영상 썸네일</span>
            <Art name="time" className={s.time} />
            <span className={s.timeText}>00:27</span>
            <span className={s.replayFoot}>
              <span>
                {i + 1}. {name}
              </span>
              <span>다시보기 ›</span>
            </span>
          </div>
        ))}
      </section>

      <section className={`${s.section} ${s.wits}`}>
        <Art name="wits-shadow" className={s.shadow} />
        <Art name="wits-card" className={s.card} />
        <h2 className={s.title}>WITS 앱에서 사연 보내기 · 다시보기</h2>
        <p className={s.sub}>QR 코드를 스캔하면 바로 연결됩니다</p>
        <Art name="qr-box" className={s.qrBox} />
        {link && <QRCodeSVG value={link} level="M" className={s.qr} />}
      </section>
    </div>
  );
}
