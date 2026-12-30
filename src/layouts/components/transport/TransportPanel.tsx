import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useLang } from '@renderer/lib/i18n';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { hasLoc, t } from '@renderer/lib/loc';
import subwayMap from '@renderer/assets/photos/insadong/transport/subway-map.png';
import marker from '@renderer/assets/photos/insadong/transport/marker.png';
import parkingAppIcon from '@renderer/assets/photos/insadong/transport/parking/app-icon.png';
import parkingQrAndroid from '@renderer/assets/photos/insadong/transport/parking/qr-android.png';
import parkingQrIos from '@renderer/assets/photos/insadong/transport/parking/qr-ios.png';
import parkingScreens from '@renderer/assets/photos/insadong/transport/parking/screens.png';
import { ZoomableImage } from '@layouts/components/ZoomableImage';
import styles from './TransportPanel.module.css';
import { useFitText } from '@layouts/components/fitText';

export type TransportTab = 0 | 1 | 2;

/** Tab labels: sheet keys, the same on every site. */
const TAB_KEYS = ['Transport_Public', 'Transport_Map', 'Transport_Parking'];
/** A round badge and the sheet row beside it. */
interface Line {
  glyph: string;
  color: string;
  key: string;
}

/** What differs between the sites that draw this page. */
export interface TransportSite {
  subway: readonly Line[];
  /** The bus lines, a row at a time. */
  buses: readonly (readonly Line[])[];
  areaMap: string;
  /** The rows under the map: a heading and where the kiosks stand. */
  mapFooter?: { title: string; text: string };
  /** The public car parks nearby, under 종로Pick: a heading and a row each. */
  parkingLots?: { title: string; rows: readonly string[] };
}

/**
 * 종로Pick store links, rendered as LIVE QR codes over the plate art.
 *
 * The art (qr-android.png / qr-ios.png) carries the white plate, the green
 * frame and the platform mark, and used to carry the code itself — both files
 * shipped a baked-in pattern that no longer pointed where these links do. The
 * plate is kept and only the code area is overlaid, so the 안드로이드 robot and
 * the IOS wordmark survive; see `.qrCode` for where the box comes from.
 *
 * ★ The iOS slug is percent-encoded. The App Store URL contains Korean
 * ("종로pick"), which a QR would otherwise carry as raw UTF-8 bytes — legal, but
 * byte-mode Korean is exactly what older scanners mis-decode. The encoded form
 * is the same URL, 65 bytes of pure ASCII, and resolves identically.
 */
const PARKING_APP_ANDROID =
  'https://play.google.com/store/apps/details?id=kr.go.jongno.pick&pcampaignid=web_share';
const PARKING_APP_IOS = 'https://apps.apple.com/kr/app/%EC%A2%85%EB%A1%9Cpick/id6473773261';

/** The pin's shape; the stylesheet gives it the site's colour. */
const MARKER_MASK = { maskImage: `url("${marker}")` };

const PARKING_SERVICE_KEYS = [
  'Transport_JongroPickServiceContent_1',
  'Transport_JongroPickServiceContent_2',
  'Transport_JongroPickServiceContent_3',
  'Transport_JongroPickServiceContent_4',
  'Transport_JongroPickServiceContent_5',
];

function Lines({
  lines,
  className = '',
}: {
  lines: readonly Line[];
  className?: string;
}): JSX.Element {
  const lang = useLang();
  return (
    <div className={styles.legendItems}>
      {lines.map(({ glyph, color, key }) => (
        <span key={key} className={`${styles.legendItem} ${className}`}>
          <span className={styles.badge} style={{ background: color }}>
            {glyph}
          </span>
          {t(key, lang)}
        </span>
      ))}
    </div>
  );
}

function Bullets({ keys }: { keys: readonly string[] }): JSX.Element {
  const lang = useLang();
  return (
    <ul className={styles.serviceList}>
      {keys.map((key) => (
        <li key={key} className={styles.serviceItem}>
          <span className={styles.serviceDot} />
          {t(key, lang)}
        </li>
      ))}
    </ul>
  );
}

interface TransportPanelProps {
  site: TransportSite;
  initialTab?: TransportTab;
}

/** 교통안내 of 인사동 and 혜화: 대중교통 / the area map / 주차장. The site draws the header and the rail. */
export function TransportPanel({ site, initialTab = 0 }: TransportPanelProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* Korean tab names fit the tab on one line; the other languages do not.
     See "Other languages" in the CSS. */
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<TransportTab>(initialTab);

  useFitText(tabsRef, styles.tab, wide, 0.72, lang);

  const tabs = (
    <div ref={tabsRef} className={lowReach ? `${styles.tabs} ${styles.tabsFoot}` : styles.tabs}>
      {TAB_KEYS.map((key, i) => (
        <button
          key={key}
          type="button"
          className={`${styles.tab} ${wide ? styles.tabLong : ''} ${tab === i ? styles.tabSelected : ''}`}
          onClick={() => {
            setTab(i as TransportTab);
            /* 재생조건: Transport-1 진입 · Transport-2 주차정보 (the 주차장 tab). */
            void window.api.kiosk.setScreen(i === 2 ? 'transport_category' : 'transport');
          }}
        >
          {t(key, lang)}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className={lowReach ? `${styles.results} ${styles.resultsFoot}` : styles.results}>
        {!lowReach && tabs}

        <div key={tab} className={`${styles.card} ${tab === 1 ? '' : styles.cardShadow}`}>
          {tab === 0 ? (
            <>
              <div className={styles.transitTop}>
                <h2 className={styles.cardTitle}>
                  {/* One row now (2026-09-30): Transport_Subway / Transport_Bus were folded
                      into Transport_SubwayAndBus, and t() on a removed key prints the key. */}
                  {hasLoc('Transport_SubwayAndBus')
                    ? t('Transport_SubwayAndBus', lang)
                    : `${t('Transport_Subway', lang)}/${t('Transport_Bus', lang)}`}
                </h2>
                <ZoomableImage className={styles.mapWrap} src={subwayMap} />
              </div>

              <div className={styles.legendRow}>
                <span className={styles.marker} style={MARKER_MASK} />
                <Lines lines={site.subway} />
              </div>

              <div className={`${styles.legendRow} ${styles.legendRowBus}`}>
                <span className={styles.marker} style={MARKER_MASK} />
                <div className={styles.legendColumn}>
                  {site.buses.map((lines) => (
                    <Lines key={lines[0]?.key} lines={lines} className={styles.legendItemBus} />
                  ))}
                </div>
              </div>
            </>
          ) : tab === 1 ? (
            <>
              <p className={styles.mapIntro}>{t('Transport_MapInfo', lang)}</p>
              <ZoomableImage className={styles.areaMapWrap} src={site.areaMap} />
              {site.mapFooter && (
                <div className={styles.kioskLocations}>
                  <p className={styles.kioskTitle}>{t(site.mapFooter.title, lang)}</p>
                  <p className={styles.kioskList}>{t(site.mapFooter.text, lang)}</p>
                </div>
              )}
            </>
          ) : (
            <>
              {/* App header: icon + name/free, QR codes for Android + iOS */}
              <div className={styles.parkingHead}>
                <div className={styles.appIdentity}>
                  <div className={styles.appIcon}>
                    <img src={parkingAppIcon} alt="" draggable={false} />
                  </div>
                  <div className={styles.appNameCol}>
                    <span className={styles.appName}>{t('Transport_JongroPick', lang)}</span>
                    <span className={styles.appFree}>{t('Transport_Free', lang)}</span>
                  </div>
                </div>
                <div className={styles.qrGroup}>
                  <span className={styles.qrTile} role="img" aria-label="Android">
                    <img className={styles.qrImg} src={parkingQrAndroid} alt="" draggable={false} />
                    <span className={styles.qrCode}>
                      <QRCodeSVG
                        value={PARKING_APP_ANDROID}
                        level="M"
                        bgColor="#ffffff"
                        fgColor="#000000"
                        style={{ width: '100%', height: '100%', display: 'block' }}
                      />
                    </span>
                  </span>
                  <span className={styles.qrTile} role="img" aria-label="iOS">
                    <img className={styles.qrImg} src={parkingQrIos} alt="" draggable={false} />
                    <span className={styles.qrCode}>
                      <QRCodeSVG
                        value={PARKING_APP_IOS}
                        level="M"
                        bgColor="#ffffff"
                        fgColor="#000000"
                        style={{ width: '100%', height: '100%', display: 'block' }}
                      />
                    </span>
                  </span>
                </div>
              </div>

              {/* Four app screenshots (single composed image) */}
              <div className={styles.parkingScreens}>
                <img src={parkingScreens} alt="" draggable={false} />
              </div>

              <div className={styles.parkingDivider} />

              {/* App detail */}
              <div className={styles.parkingSection}>
                <p className={styles.parkingSubhead}>{t('Transport_AppDetail', lang)}</p>
                <div className={styles.parkingDesc}>
                  {t('Transport_AppDetailContent', lang)
                    .split('\n')
                    .map((line, i) => (
                      <span key={i}>{line}</span>
                    ))}
                </div>
              </div>

              <div className={styles.parkingDivider} />

              {/* 5 key services */}
              <div className={styles.parkingServices}>
                <p className={styles.parkingServicesTitle}>
                  {t('Transport_JongroPickService', lang)}
                </p>
                <Bullets keys={PARKING_SERVICE_KEYS} />
              </div>

              {site.parkingLots && (
                <>
                  <div className={styles.parkingDivider} />
                  <div className={styles.parkingServices}>
                    <p className={styles.parkingServicesTitle}>{t(site.parkingLots.title, lang)}</p>
                    <Bullets keys={site.parkingLots.rows} />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {lowReach && tabs}
    </>
  );
}
