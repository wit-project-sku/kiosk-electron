import { Fragment, useRef, type CSSProperties } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useFitText } from '../fitText';
import { HelloTopics, type HelloTopic } from './HelloTopics';
import styles from './HelloPanel.module.css';

export type HelloTab = 'profile' | 'hobbies' | 'health';

export interface HelloField {
  label: string;
  value: string;
}

export interface HelloSocial {
  id: string;
  icon: string;
  /** The account its QR code opens. */
  url: string;
}

interface HelloPanelProps {
  tabs: readonly { id: HelloTab; label: string }[];
  tab: HelloTab;
  onTab: (tab: HelloTab) => void;
  /** The mascot's looping clip. */
  video: string;
  name: HelloField;
  /** 출생, 출신 …, beside the portrait. */
  profile: readonly HelloField[];
  /** 특기, 취미 …, under it. One without a value is left out. */
  details: readonly HelloField[];
  hobbies: readonly HelloTopic[];
  health: readonly HelloTopic[];
  tags: readonly string[];
  socials: readonly HelloSocial[];
  /** `--hello-*`: see HelloPanel.module.css. */
  vars?: CSSProperties;
}

/** The narrowest the type may shrink, by what has to fit. */
const TAB_FIT = 0.72;
const DETAIL_FIT = 0.7;
const TAG_FIT = 0.6;

function HelloFooter({
  tags,
  socials,
  className = '',
}: Pick<HelloPanelProps, 'tags' | 'socials'> & { className?: string }): JSX.Element {
  const lang = useLang();
  const ref = useRef<HTMLDivElement>(null);
  /* A translated tag can be wider than its 322 pill: the pills grow, and their type shrinks as one. */
  useFitText(ref, styles.footer, lang !== 'ko', TAG_FIT, tags.join('|'));
  return (
    <div ref={ref} className={`${styles.footer} ${className}`}>
      {/* By place: two tags can read the same in another language. */}
      {tags.map((tag, i) => (
        <span key={i} className={styles.hashtag}>
          {tag}
        </span>
      ))}
      <div className={styles.socials}>
        {socials.map((s) => (
          <Fragment key={s.id}>
            <img className={styles.socialIcon} src={s.icon} alt="" draggable={false} />
            <div className={styles.socialQr}>
              <QRCodeSVG value={s.url} level="M" />
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** 안녕 '…' of 오색 and 화성: everything between the header and the banner. */
export function HelloPanel({
  tabs,
  tab,
  onTab,
  video,
  name,
  profile,
  details,
  hobbies,
  health,
  tags,
  socials,
  vars,
}: HelloPanelProps): JSX.Element {
  const lang = useLang();
  const low = useAccessibilityStore((s) => s.lowReach);
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  useFitText(tabsRef, styles.tab, wide, TAB_FIT, lang);
  /* In Korean too: the sheet's copy is longer than the frame's. */
  useFitText(detailsRef, styles.details, true, DETAIL_FIT, `${lang}|${tab}`, 'height');

  return (
    <div className={low ? `${styles.root} ${styles.low}` : styles.root} style={vars}>
      <div ref={tabsRef} className={styles.tabs}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={`${styles.tab} ${wide ? styles.tabLong : ''} ${tab === id ? styles.tabSelected : ''}`}
            onClick={() => onTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <div className={styles.card}>
          <div className={styles.portrait}>
            {/* No poster: a still would flash in the circle before the clip's first frame. */}
            <video
              src={video}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
            />
          </div>

          <div className={styles.profile}>
            <div className={`${styles.row} ${styles.rowName}`}>
              <p className={styles.label}>{name.label}</p>
              <span className={styles.namePlate}>{name.value}</span>
            </div>
            {profile.map((row) => (
              <div key={row.label} className={styles.row}>
                <p className={styles.label}>{row.label}</p>
                <p className={styles.value}>{row.value}</p>
              </div>
            ))}
          </div>

          <div className={styles.divider} />

          <div ref={detailsRef} className={styles.details}>
            {details
              .filter((row) => row.value)
              .map((row) => (
                <div key={row.label} className={styles.detailRow}>
                  <p className={styles.detailLabel}>{row.label}</p>
                  <p className={styles.detailValue}>{row.value}</p>
                </div>
              ))}
          </div>

          <HelloFooter tags={tags} socials={socials} className={styles.footerProfile} />
        </div>
      ) : (
        <HelloTopics
          key={tab}
          layout={tab === 'hobbies' ? 'rows' : 'gallery'}
          topics={tab === 'hobbies' ? hobbies : health}
          footer={<HelloFooter tags={tags} socials={socials} className={styles.footerTopics} />}
        />
      )}
    </div>
  );
}
