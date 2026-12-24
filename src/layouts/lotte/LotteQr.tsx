/**
 * The red-ringed QR box the new 롯데 screens share. A live QR once its link exists (lotteLinks.ts);
 * until then, the Figma artwork — so a visitor is never sent to a page that is not there.
 */
import { QRCodeSVG } from 'qrcode.react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import ui from './lotteUi.module.css';

/**
 * How every 롯데 QR is drawn — the 제주 코스 QR's settings (JejuAiDetail), which phones read off the
 * kiosk glass where the 롯데 ones at level M failed (2026-12-23):
 *  · level L: glass is never scratched or creased, so error correction only costs modules
 *    (the 뭐하지 결과 link went 61² → 53²); boostLevel still lifts it when the version has room.
 *  · marginSize 0: the quiet zone is the box's own white padding.
 *  · crispEdges, black on white: antialiased module borders turn a scaled-down QR to grey mush.
 */
export const LOTTE_QR = {
  level: 'L',
  marginSize: 0,
  shapeRendering: 'crispEdges',
  bgColor: '#ffffff',
  fgColor: '#000000',
} as const;

export function LotteQr({ value, className }: { value: string | null; className?: string }): JSX.Element {
  return (
    <div className={`${ui.qrBox} ${className ?? ''}`}>
      {value ? (
        <QRCodeSVG value={value} {...LOTTE_QR} />
      ) : (
        <img src={lotteIconUrl('qr-placeholder')} alt="" draggable={false} />
      )}
    </div>
  );
}
