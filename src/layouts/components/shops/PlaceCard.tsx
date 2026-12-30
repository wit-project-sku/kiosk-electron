import type { ReactNode } from 'react';
import { useLang } from '@renderer/lib/i18n';
import styles from './PlaceCard.module.css';

export interface PlaceCardProps {
  name: ReactNode;
  category: string;
  address: ReactNode;
  /** The third line: the description, or a facility's phone. */
  line: ReactNode;
  /** Two, or a facility's one. */
  photos: readonly (string | undefined)[];
  onOpen: () => void;
  /** 도와줘 '휴' (7956:75860): one 382×213 photo and a grey third line. */
  facility?: boolean;
  /** As wide as its place, the photos under the text (혜화 꿀Pick, two to a row). */
  stacked?: boolean;
}

/** One place on a PlaceList or in ListSearch's results (Figma 7525:77720), 1820 wide. */
export function PlaceCard({
  name,
  category,
  address,
  line,
  photos,
  onOpen,
  facility = false,
  stacked = false,
}: PlaceCardProps): JSX.Element {
  const lang = useLang();
  const cardClass = [
    styles.card,
    facility && styles.facility,
    stacked && styles.stacked,
    lang !== 'ko' && styles.long,
    (lang === 'ja' || lang === 'zh') && styles.cjk,
  ];
  return (
    <button type="button" className={cardClass.filter(Boolean).join(' ')} onClick={onOpen}>
      <div className={styles.info}>
        <div className={styles.nameRow}>
          <span className={styles.name}>{name}</span>
          {category && (
            <span className={styles.cat}>
              <span className={styles.dot} />
              {category}
            </span>
          )}
        </div>
        <p className={styles.address}>{address}</p>
        <p className={styles.line}>{line}</p>
      </div>
      <div className={styles.photos}>
        {photos.map((src, i) => (
          <div key={i} className={styles.thumb}>
            {src && <img src={src} alt="" draggable={false} loading="lazy" />}
          </div>
        ))}
      </div>
    </button>
  );
}
