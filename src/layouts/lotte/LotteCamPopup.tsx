import { pick, type Lang } from '@renderer/lib/i18n';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import styles from './LotteCamPopup.module.css';

/*
 * 롯데 촬영 대기 팝업 (Figma 9AQJKomVdGNH33y9X4hlm3 · 15:61).
 *
 * The other sites show one baked PNG (band + model photo). 롯데 builds the band in code — the dark-red
 * strip, the yellow arrow (15:70) and the line (15:69) — so the line follows the kiosk language, and
 * only the model photo below it is an image. It draws at Figma's own 1778 × 2655 and is scaled into
 * the same 1450-wide slot the PNG popup fills (HanbokSelect.module.css · .camPopup), so the two line up.
 */
const LINE: Partial<Record<Lang, string>> = {
  ko: '“왼쪽 화면을 먼저 보시고\n화면사이 카메라를 봐주세요.”',
  en: '“Look at the left screen first,\nthen at the camera between the screens.”',
  ja: '“まず左の画面を見て、\n画面の間のカメラを見てください。”',
  zh: '“请先看左侧屏幕，\n再看两块屏幕之间的摄像头。”',
  vi: '“Hãy nhìn màn hình bên trái,\nrồi nhìn camera giữa hai màn hình.”',
  th: '“ดูหน้าจอด้านซ้ายก่อน\nแล้วมองกล้องระหว่างหน้าจอ”',
  ru: '“Сначала посмотрите на левый экран,\nзатем в камеру между экранами.”',
  id: '“Lihat layar kiri dulu,\nlalu lihat kamera di antara layar.”',
};

export function LotteCamPopup({ lang }: { lang: Lang }) {
  const line = pick(LINE, lang);
  // Longer languages step down a size so the two lines stay inside the band.
  const long = line.split('\n').some((l) => l.length > 30);
  return (
    <div className={styles.popup}>
      <div className={styles.band}>
        <img src={lotteIconUrl('camera-popup-arrow')} className={styles.arrow} alt="" draggable={false} />
        <p className={`${styles.line} ${long ? styles.lineLong : ''}`}>{line}</p>
      </div>
      <img src={lotteIconUrl('camera-popup-photo')} className={styles.photo} alt="" draggable={false} />
    </div>
  );
}
