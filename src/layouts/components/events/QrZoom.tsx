import qrCodeImg from '@renderer/assets/event-qr.png';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';

interface QrZoomProps {
  styles: Readonly<Record<string, string>>;
  onClose: () => void;
}

/** The 이벤트 QR, enlarged over the page. Outside or ✕ closes it. */
export function QrZoom({ styles, onClose }: QrZoomProps): JSX.Element {
  const lang = useLang();
  return (
    <div className={`${styles.modalOverlay} ${styles.qrOverlay ?? ''}`} onClick={onClose}>
      <div className={styles.qrZoomBox} onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.qrZoomClose} onClick={onClose} aria-label="닫기">
          ✕
        </button>
        <div className={styles.qrZoomFrame}>
          <img
            src={qrCodeImg}
            alt="QR"
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            draggable={false}
          />
          <span className={`${styles.qrCorner} ${styles.qrCornerTL}`}>⌜</span>
          <span className={`${styles.qrCorner} ${styles.qrCornerTR}`}>⌝</span>
          <span className={`${styles.qrCorner} ${styles.qrCornerBL}`}>⌞</span>
          <span className={`${styles.qrCorner} ${styles.qrCornerBR}`}>⌟</span>
        </div>
        <p className={styles.qrZoomHint}>{ui('qrAlign', lang)}</p>
      </div>
    </div>
  );
}
