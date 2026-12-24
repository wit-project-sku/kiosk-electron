import type { CSSProperties, ReactNode } from 'react';
import styles from './HelloTopics.module.css';

export interface HelloTopic {
  id: string;
  /** What the photo shows, e.g. 테니스. */
  name: string;
  title: string;
  /** Its line breaks are kept. */
  body: string;
  photo: string | undefined;
}

interface HelloTopicsProps {
  /** `rows`: text and photo side by side, alternating. `gallery`: the photos in a row, then the texts. */
  layout: 'rows' | 'gallery';
  topics: readonly HelloTopic[];
  /** The hashtag and SNS row at the card's foot. */
  footer: ReactNode;
  className?: string;
  /** `--hello-*`: see HelloTopics.module.css. */
  vars?: CSSProperties;
}

function TopicText({ topic }: { topic: HelloTopic }): JSX.Element {
  return (
    <div className={styles.text}>
      <p className={styles.title}>{topic.title}</p>
      <p className={styles.body}>{topic.body}</p>
    </div>
  );
}

function TopicPhoto({ topic, className }: { topic: HelloTopic; className?: string }): JSX.Element | null {
  if (!topic.photo) return null;
  return (
    <img className={className} src={topic.photo} alt={topic.name} data-topic={topic.id} draggable={false} />
  );
}

/** 취미생활 (`rows`) and 건강습관 (`gallery`) of 안녕 '…': every topic on one card, which scrolls when long. */
export function HelloTopics({
  layout,
  topics,
  footer,
  className = '',
  vars,
}: HelloTopicsProps): JSX.Element {
  return (
    <div className={`${styles.wrap} ${className}`} style={vars} data-testid="hello-topics">
      <div className={styles.card}>
        {layout === 'rows' ? (
          topics.map((topic) => (
            <div key={topic.id} className={styles.row}>
              <TopicText topic={topic} />
              <TopicPhoto topic={topic} className={styles.photo} />
            </div>
          ))
        ) : (
          <>
            <div className={styles.gallery}>
              {topics.map((topic) => (
                <TopicPhoto key={topic.id} topic={topic} className={styles.galleryPhoto} />
              ))}
            </div>
            {topics.map((topic) => (
              <TopicText key={topic.id} topic={topic} />
            ))}
          </>
        )}
        {footer}
      </div>
    </div>
  );
}
