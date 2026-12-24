import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import styles from './EmbedBody.module.css';

interface EmbedBodyProps {
  title: string;
  /** The site to embed. Empty draws the title and a "no website" line instead. */
  url: string;
  /** The site's own top and bottom for the box (x170, 1820 wide, is the same everywhere). */
  className: string | undefined;
  /** Fixed body height in px instead of the class's bottom. */
  bodyHeight?: number;
}

/**
 * The white body box of a web screen (위드마켓 · 이벤트) with the site's <webview> in it. The page
 * around it — header, left nav, banner — stays the site's own.
 */
export function EmbedBody({ title, url, className, bodyHeight }: EmbedBodyProps): JSX.Element {
  const lang = useLang();
  return (
    <div
      className={`${styles.body} ${className}`}
      style={bodyHeight !== undefined ? { height: `${bodyHeight}px`, bottom: 'auto' } : undefined}
    >
      {url ? (
        // eslint-disable-next-line react/no-unknown-property
        <webview src={url} partition="persist:embeds" className={styles.embed} />
      ) : (
        <div className={styles.placeholder}>
          <p>{title}</p>
          <p className={styles.placeholderHint}>{ui('noWebsite', lang)}</p>
        </div>
      )}
    </div>
  );
}
