import type { KioskController } from '@renderer/hooks/useKioskController';
import { screenTitle, useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { WEB_EMBED_URLS } from '@shared/constants/webEmbeds';
import { EmbedBody } from '@layouts/components/web/EmbedBody';
import { HyehwaPageFrame } from './HyehwaPageFrame';
import { pageSubtitle } from './pageSubtitle';
import styles from './HyehwaMarket.module.css';

const TITLE = '위드마켓';

/** 위드마켓 — the WITStore site in the 혜화 frame, as on 인사동 and 오색시장. */
export function HyehwaMarket({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const title = screenTitle(TITLE, lang);
  return (
    <HyehwaPageFrame controller={controller} title={title} subtitle={pageSubtitle(TITLE, lang)}>
      <EmbedBody
        title={title}
        url={WEB_EMBED_URLS.market}
        className={`${styles.body} ${lowReach ? styles.bodyLow : ''}`}
      />
    </HyehwaPageFrame>
  );
}
