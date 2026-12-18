import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLang } from '@renderer/lib/i18n';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { storyText } from './storyCopy';
import { toStory, type Story } from './storyData';
import { storySubmitLink } from './storyLink';
import { useStories } from './useStories';
import s from './StoriesPage.module.css';

/** What differs between the sites with 오늘의 사연. */
export interface StoriesSite {
  /** Draws the list's page, from its header down to y700. */
  Frame: ComponentType<{
    controller: KioskController;
    title: string;
    subtitle: string;
    children: ReactNode;
  }>;
  /** Top left of the 보기 page, which has no header of the site's. */
  brand: { name: string; pin: string | undefined };
  /** `--story-*` colours of the 보기 page; 롯데's where left out. */
  vars?: CSSProperties;
  /** Voice lines of the three states, on a site with voice guidance. */
  voice?: Record<'list' | 'empty' | 'view', readonly string[]>;
}

const KIND_KEY = {
  photo: 'Story_Type_Photo',
  video: 'Story_Type_Video',
  text: 'Story_Type_Text',
} as const;
/** A sheet sentence drawn as a heading drops its closing full stop. */
const plain = (line: string): string => line.replace(/[.。]\s*$/, '');

function SendQr({ link, className }: { link: string | null; className?: string }): JSX.Element {
  return (
    <div className={`${s.qrBox} ${className ?? ''}`}>
      {link && <QRCodeSVG value={link} level="M" />}
    </div>
  );
}

function SendCard({ link }: { link: string | null }): JSX.Element {
  const lang = useLang();
  return (
    <div className={s.qrCard}>
      <SendQr link={link} />
      <div className={s.qrText}>
        <span className={s.qrTitle}>{storyText('Story_Send', lang)}</span>
        <span className={s.qrSub}>{storyText('Story_QR_Sub', lang)}</span>
      </div>
    </div>
  );
}

/**
 * 오늘의 사연 of 롯데 and 혜화 — Figma C-05 (목록, 8768:910), C-06 (없음, 8768:1120), C-07 (보기,
 * 8768:1280).
 *
 * Opened from the home; no auto-play. Stories are only read here — sending one happens on the WITS
 * page (QR). The 보기 screen is the frame's full-bleed page: its '오늘의 사연' tag goes back to the
 * list, ‹ 이전 · 다음 › step through, and the kiosk's idle timer returns home.
 */
export function StoriesPage({
  controller,
  site,
}: {
  controller: KioskController;
  site: StoriesSite;
}): JSX.Element {
  const { Frame } = site;
  const lang = useLang();
  const live = useStories();
  const stories = useMemo(() => (live ?? []).map(toStory), [live]);
  /* By id, not position: the list refreshes each minute and a story can be hidden meanwhile. */
  const [openId, setOpenId] = useState<number | null>(null);
  const open = stories.findIndex((st) => st.id === openId);
  const state = open >= 0 ? 'view' : stories.length === 0 ? 'empty' : 'list';
  useVoiceIntro(site.voice?.[state] ?? null);
  /* 사연 보내기 — this site's WITS page (the same QR on the list and on 보기). */
  const sendLink = storySubmitLink(controller.kioskId);

  if (open >= 0) {
    return (
      <StoryView
        site={site}
        sendLink={sendLink}
        stories={stories}
        index={open}
        onIndex={(i) => setOpenId(stories[i]?.id ?? null)}
        onClose={() => setOpenId(null)}
      />
    );
  }

  return (
    <Frame
      controller={controller}
      title={storyText('Story_Title', lang)}
      subtitle={storyText('Story_Subtitle', lang)}
    >
      <div className={s.column}>
        {stories.length === 0 ? (
          <div className={`${s.card} ${s.empty}`}>
            <span className={s.emptyMark}>…</span>
            <span className={s.emptyTitle}>{plain(storyText('Story_Empty', lang))}</span>
            <span className={s.emptySub}>{storyText('Story_Empty_Sub', lang)}</span>
          </div>
        ) : (
          <div className={s.list}>
            <div className={s.listHead}>
              <h2 className={s.heading}>{storyText('Story_Count', lang, { n: stories.length })}</h2>
              <span className={s.order}>{storyText('Story_Order', lang)}</span>
            </div>
            {stories.map((st) => (
              <button key={st.id} type="button" className={s.item} onClick={() => setOpenId(st.id)}>
                <span className={s.thumb}>{storyText(KIND_KEY[st.kind], lang)}</span>
                <span className={s.itemText}>
                  <span className={s.itemTitle}>{st.title}</span>
                  <span className={s.itemMeta}>
                    {st.author} · {st.date}
                  </span>
                </span>
                <span className={s.view}>{storyText('Story_View', lang)}</span>
              </button>
            ))}
          </div>
        )}
        <SendCard link={sendLink} />
      </div>
    </Frame>
  );
}

const pad = (n: number): string => String(n).padStart(2, '0');

function StoryView({
  site,
  sendLink,
  stories,
  index,
  onIndex,
  onClose,
}: {
  site: StoriesSite;
  sendLink: string | null;
  stories: readonly Story[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}): JSX.Element {
  const story = stories[index]!;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lang = useLang();
  const [progress, setProgress] = useState(0);
  useEffect(() => setProgress(0), [index]);
  const isVideo = story.kind === 'video';

  return (
    <div className={s.view_root} style={site.vars}>
      <div className={s.top}>
        <span className={s.brand}>
          {site.brand.pin && <img src={site.brand.pin} alt="" draggable={false} />}
          {site.brand.name}
        </span>
        <span className={s.clock}>
          {now.getFullYear()}-{pad(now.getMonth() + 1)}-{pad(now.getDate())} | {pad(now.getHours())}
          :{pad(now.getMinutes())}
        </span>
      </div>

      <div className={s.bar}>
        <button type="button" className={s.tag} onClick={onClose}>
          {storyText('Story_Title', lang)}
        </button>
        <span className={s.count}>
          {index + 1} / {stories.length}
        </span>
      </div>

      <div className={s.media}>
        {story.mediaUrl ? (
          isVideo ? (
            <video
              ref={videoRef}
              src={story.mediaUrl}
              autoPlay
              muted
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setProgress(v.duration ? v.currentTime / v.duration : 0);
              }}
            />
          ) : (
            <img src={story.mediaUrl} alt="" draggable={false} />
          )
        ) : (
          <span className={s.mediaHold}>{storyText('Story_Media', lang)}</span>
        )}
      </div>

      <div className={s.text}>
        <span className={s.title}>{story.title}</span>
        <span className={s.body}>{story.body}</span>
        <span className={s.from}>{storyText('Story_Author', lang, { name: story.author })}</span>
      </div>

      {isVideo && (
        <div className={s.progress}>
          <span style={{ width: `${progress * 100}%` }} />
        </div>
      )}

      <div className={s.foot}>
        <SendQr link={sendLink} className={s.qr} />
        <div className={s.footText}>
          <span className={s.footTitle}>{storyText('Story_SendMine', lang)}</span>
          <span className={s.footSub}>{storyText('Story_SendSub', lang)}</span>
        </div>
        <span className={s.spacer} />
        <span className={s.nav}>
          <button type="button" disabled={index === 0} onClick={() => onIndex(index - 1)}>
            ‹ {storyText('Story_Prev', lang)}
          </button>
          {' · '}
          <button
            type="button"
            disabled={index === stories.length - 1}
            onClick={() => onIndex(index + 1)}
          >
            {storyText('Story_Next', lang)} ›
          </button>
        </span>
      </div>
    </div>
  );
}
