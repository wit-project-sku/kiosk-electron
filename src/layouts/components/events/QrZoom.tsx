import qrCodeImg from '@renderer/assets/event-qr.png';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import shared from './EventsPage.module.css';

interface QrZoomProps {
  styles: Readonly<Record<string, string>>;
  onClose: () => void;
}

/** The 이벤트 QR, enlarged over the page. Outside or ✕ closes it. */
export function QrZoom({ styles, onClose }: QrZoomProps): JSX.Element {
  const lang = useLang();
  return (
    <div className={`${styles.modalOverlay} ${styles.qrOverlay ?? ''}`} onClick={onClose}>
      <div className={shared.qrZoomBox} onClick={(e) => e.stopPropagation()}>
        <button type="button" className={shared.qrZoomClose} onClick={onClose} aria-label="닫기">
          ✕
        </button>
        <div className={shared.qrZoomFrame}>
          <img
            src={qrCodeImg}
            alt="QR"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            draggable={false}
          />
          <span className={`${shared.qrCorner} ${shared.qrCornerTL}`}>⌜</span>
          <span className={`${shared.qrCorner} ${shared.qrCornerTR}`}>⌝</span>
          <span className={`${shared.qrCorner} ${shared.qrCornerBL}`}>⌞</span>
          <span className={`${shared.qrCorner} ${shared.qrCornerBR}`}>⌟</span>
        </div>
        <p className={`${shared.qrZoomHint} ${styles.qrZoomHint}`}>{ui('qrAlign', lang)}</p>
      </div>
    </div>
  );
}
