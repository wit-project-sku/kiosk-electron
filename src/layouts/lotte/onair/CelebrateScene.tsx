/** 축하 사연 1~3 (Figma 10790:254 · 10790:296 · 10790:338): one sample story in three layouts. */
import type { CSSProperties } from 'react';
import type { OnAirScene } from '@shared/types/onAirTest';
import { onAirUrl } from './onAirAssets';
import styles from './CelebrateScene.module.css';

type Variant = Exclude<OnAirScene, 'confession'>;

/** The design's own sample copy: no story is read from the server. */
const STORY = {
  title: '해피바이러스 님의 사연',
  body: '오늘 결혼 1주년이에요! 1년 전처럼 둘이 한복 입고 사진도 찍고, 작은 케이크로 축하했어요. 앞으로도 지금처럼 서로 많이 웃게 해 주자. 여보, 1주년 축하해!',
  captions: ['축하할 일이 생겼대요!!', '해피바이러스 님의 소식이에요~'],
  weekday: '금',
  time: '12:30',
} as const;

interface Look {
  accent: string;
  background: string;
  modelBg: string;
  host: string;
  chip: CSSProperties;
  clap: CSSProperties;
  title: CSSProperties;
  cardTop: number;
  bubble: CSSProperties;
  tail: CSSProperties;
  /** Figma export number of the deco, clap and tail art, which carry the accent colour. */
  art: 1 | 2 | 3;
}

const LOOKS: Record<Variant, Look> = {
  celebrate1: {
    accent: '#dc3124',
    background: 'linear-gradient(#fff8f7, #f7dad6)',
    modelBg: '#f8dcd9',
    host: '로시',
    chip: { left: 1271, top: 2921.5, borderRadius: 40 },
    clap: { left: 1539, top: 2919 },
    title: { left: 144, top: 842 },
    cardTop: 996,
    bubble: { left: 965, top: 3120, height: 240, borderRadius: 40, background: '#f9e3e0' },
    tail: { left: 925, top: 3208 },
    art: 1,
  },
  celebrate2: {
    accent: '#ff7f0f',
    background: 'linear-gradient(#fffaf5, #ffe6cf)',
    modelBg: '#ffe8d1',
    host: '귤이',
    chip: { left: 1269, top: 2917.5, borderRadius: 60 },
    clap: { left: 1537, top: 2915 },
    title: { left: 705, top: 322 },
    cardTop: 500,
    bubble: { left: 976, top: 3132, height: 240, borderRadius: 72, background: '#fff' },
    tail: { left: 936, top: 3220 },
    art: 2,
  },
  celebrate3: {
    accent: '#fe6c50',
    background: 'linear-gradient(#fff8f6, #fce2db)',
    modelBg: '#ffe4de',
    host: '인사',
    chip: { left: 980, top: 2997, borderRadius: 60 },
    clap: { left: 1248, top: 2994.5 },
    title: { left: 705, top: 322 },
    cardTop: 500,
    bubble: { left: 980, top: 3164, height: 240, borderRadius: 72, background: '#fff' },
    tail: { left: 940, top: 3252 },
    art: 3,
  },
};

function Art({ name, className }: { name: string; className?: string }): JSX.Element {
  return <img src={onAirUrl(name)} alt="" className={className} draggable={false} />;
}

export function CelebrateScene({ variant }: { variant: Variant }): JSX.Element {
  const look = LOOKS[variant];
  const [first, second] = STORY.captions;
  return (
    <div
      className={styles.root}
      style={{ background: look.background, '--accent': look.accent } as CSSProperties}
    >
      <Art name={`deco${look.art}`} className={styles.deco} />

      <div className={styles.logo}>
        <span className={styles.logoBubble} />
        <Art name="logo-tail" className={styles.logoTail} />
        <Art name="logo-heart" className={styles.logoHeart} />
        <span className={styles.logoWith}>위드</span>
        <span className={styles.logoOnAir}>On Air</span>
      </div>
      <div className={styles.time}>
        <span className={styles.weekday}>{STORY.weekday}</span>
        <span>{STORY.time}</span>
      </div>

      {variant === 'celebrate1' && (
        <>
          <p className={`${styles.caption} ${styles.captionCentred}`} style={{ top: 472 }}>
            {first}
          </p>
          <p className={`${styles.caption} ${styles.captionCentred}`} style={{ top: 595 }}>
            {second}
          </p>
          <div className={styles.panel} />
        </>
      )}

      <p className={styles.title} style={look.title}>
        {STORY.title}
      </p>
      <div className={styles.card} style={{ top: look.cardTop }}>
        <Art name="story-photo" className={styles.photo} />
        <div className={styles.body}>
          <p>{STORY.body}</p>
        </div>
      </div>

      {variant === 'celebrate2' && (
        <>
          <p className={styles.cheer} style={{ top: 2371, fontSize: 100 }}>
            결혼 1주년 축하해요!
          </p>
          <p className={styles.cheer} style={{ top: 2499, fontSize: 90, opacity: 0.7 }}>
            정말 행복해 보여요!
          </p>
          <p className={styles.cheer} style={{ top: 2607, fontSize: 80, opacity: 0.5 }}>
            멋있어요^^
          </p>
        </>
      )}
      {variant === 'celebrate3' && (
        <>
          <div className={styles.strip} />
          <p className={styles.caption} style={{ left: 178, top: 2248 }}>
            {first}
          </p>
          <p className={styles.caption} style={{ left: 178, top: 2371 }}>
            {second}
          </p>
        </>
      )}

      <div className={styles.model} style={{ background: look.modelBg }}>
        <Art name="model" />
      </div>
      <span className={styles.chip} style={look.chip}>
        {look.host}
      </span>
      <span className={styles.clap} style={look.clap}>
        <Art name={`clap${look.art}`} />
      </span>

      {variant === 'celebrate1' && (
        <div className={styles.bubbleBehind}>
          <p>정말 로맨틱한 말씀이에요!</p>
        </div>
      )}
      <div className={styles.bubble} style={look.bubble}>
        {variant === 'celebrate1' && (
          <p className={styles.bubbleBig}>결혼 1주년 진심으로 축하해요!</p>
        )}
        {variant === 'celebrate2' && (
          <p className={styles.bubbleLines}>
            {first}
            <br />
            {second}
          </p>
        )}
        {variant === 'celebrate3' && <p className={styles.bubbleSmall}>결혼 1주년 축하해요!</p>}
      </div>
      <span className={styles.tail} style={look.tail}>
        <Art name={look.art === 1 ? 'tail1' : 'tail2'} />
      </span>
    </div>
  );
}
