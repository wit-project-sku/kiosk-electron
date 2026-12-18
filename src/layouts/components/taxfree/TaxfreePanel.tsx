import { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '@shared/types/kiosk';
import { taxfreeUrl } from '@shared/constants/webEmbeds';
import type { Lang } from '@renderer/lib/i18n';
import { sheetText, t } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useFitText } from '../fitText';
import { preloadTaxFreePages, taxFreePageImg, type TaxfreeVariant } from '../taxFreePages';
import styles from './TaxfreePanel.module.css';

export type TaxfreeTab = 'refund' | 'intro' | 'merchant';

/** In drawn order, with each label's row of the site's Localization sheet. */
const TABS: readonly { id: TaxfreeTab; key: string }[] = [
  { id: 'refund', key: 'Taxfree_Apply' },
  { id: 'intro', key: 'Taxfree_Introduce' },
  { id: 'merchant', key: 'Taxfree_Enroll' },
];

const REFUND_SUBTITLE = {
  ko: '텍스리펀드 서비스를 통해 텍스를 환급해가세요',
  en: 'Get your tax refunded with the Tax Refund service',
  ja: 'タックスリファンドで税金の払い戻しを受けましょう',
  zh: '通过退税服务领取您的退税款',
  vi: 'Nhận hoàn thuế qua dịch vụ Tax Refund',
  th: 'รับคืนภาษีผ่านบริการ Tax Refund',
  ru: 'Получите возврат налога через сервис Tax Refund',
  id: 'Dapatkan pengembalian pajak lewat layanan Tax Refund',
};
const MERCHANT_SUBTITLE = {
  ko: '텍스프리 가맹점을 무상으로 신청하세요',
  en: 'Apply to become a tax-free merchant, free of charge',
  ja: 'タックスフリー加盟店を無料でご申請ください',
  zh: '免费申请成为退税商店',
  vi: 'Đăng ký làm cửa hàng miễn thuế miễn phí',
  th: 'สมัครเป็นร้านค้าปลอดภาษีฟรี',
  ru: 'Подайте заявку на tax-free — бесплатно',
  id: 'Daftar jadi toko bebas pajak, gratis',
};

/** The page's description for a tab: the sheet's row, else the copy above. 소개 shares 환급's. */
export const taxfreeSubtitle = (tab: TaxfreeTab, lang: Lang): string =>
  tab === 'merchant'
    ? sheetText('Taxfree_Subtitle2', lang, MERCHANT_SUBTITLE)
    : sheetText('Taxfree_Subtitle1', lang, REFUND_SUBTITLE);

/** The refund site's design viewport height (it is 1820 wide, like the card). */
const EMBED_HEIGHT = 2250;

// ─── 텍스프리 소개 (intro tab) — two-page image carousel ─────────────────────
// The chevron arrows AND the blue "apply" CTA are painted into the page images.
// We don't draw our own buttons — we lay transparent hotspots over the drawn
// ones so they become tappable. The "apply" CTA jumps to the refund webview tab.
function TaxRefundInfo({
  lang,
  variant,
  onGoToWebview,
}: {
  lang: SupportedLanguage;
  variant: TaxfreeVariant;
  onGoToWebview: () => void;
}): JSX.Element {
  const [page, setPage] = useState(0);
  const p1Src = taxFreePageImg('tab1-p1', lang, variant);
  const p2Src = taxFreePageImg('tab1-p2', lang, variant);

  return (
    <div className={styles.refundInfo}>
      <div
        className={`${styles.infoPage} ${page === 0 ? styles.infoPageActive : styles.infoPageHidden}`}
      >
        {p1Src && <img src={p1Src} className={styles.pageImg} alt="" draggable={false} />}
        {/* drawn '›' on the right edge → next page */}
        <button
          type="button"
          className={`${styles.navHotspot} ${styles.navHotspotRight}`}
          onClick={() => setPage(1)}
          aria-label="Next page"
        />
      </div>
      <div
        className={`${styles.infoPage} ${page === 1 ? styles.infoPageActive : styles.infoPageHidden}`}
      >
        {p2Src && <img src={p2Src} className={styles.pageImg} alt="" draggable={false} />}
        {/* drawn '‹' on the left edge → previous page */}
        <button
          type="button"
          className={`${styles.navHotspot} ${styles.navHotspotLeft}`}
          onClick={() => setPage(0)}
          aria-label="Previous page"
        />
        {/* drawn blue "apply for tax refund" CTA → tax-free webview tab */}
        <button
          type="button"
          className={styles.applyHotspot}
          onClick={onGoToWebview}
          aria-label="Apply for tax refund"
        />
      </div>
    </div>
  );
}

// ─── Tab 3 — merchant image ──────────────────────────────────────────────────
function MerchantTab({
  lang,
  variant,
}: {
  lang: SupportedLanguage;
  variant: TaxfreeVariant;
}): JSX.Element {
  const src = taxFreePageImg('tab3', lang, variant);
  return (
    <div className={styles.merchant}>
      {src && <img src={src} className={styles.pageImg} alt="" draggable={false} />}
    </div>
  );
}

// ─── The card and its tabs ───────────────────────────────────────────────────
interface TaxfreePanelProps {
  kioskId: string;
  tab: TaxfreeTab;
  onTab: (tab: TaxfreeTab) => void;
  /** The card's place in the page, under the description. */
  top: number | string;
  height: number;
  /** Whose contacts the 가맹점 page prints. Always name it: see taxFreePages.ts. */
  variant: TaxfreeVariant;
  /** Give the refund site its own 1820×2250 and scale it, instead of the card's size. */
  nativeEmbed?: boolean;
  /**
   * The customer display has a clip per tab (재생조건: 가맹점 → TaxFree-4, 환급신청 → TaxFree-2; 소개
   * keeps the entry clip). Leave off where it has none: an unmapped tab cuts to the idle reel.
   */
  tabClips?: boolean;
}

/**
 * TAX-FREE of every site but 제주, inside the site's own page. The tab is the page's, because its
 * header line follows it. Keep it mounted: the refund tab's webview loads while it waits.
 */
export function TaxfreePanel({
  kioskId,
  tab,
  onTab,
  top,
  height,
  variant,
  nativeEmbed = false,
  tabClips = false,
}: TaxfreePanelProps): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* Korean tab names fit the tab on one line; the other languages do not.
     See "Other languages" in the CSS. */
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);

  // Pre-decoded while the panel waits, so a tab switch does not flash.
  useEffect(() => preloadTaxFreePages(lang, variant), [lang, variant]);

  const webviewRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const wv = webviewRef.current as
      | (HTMLElement & { insertCSS?: (css: string) => Promise<string> })
      | null;
    if (!wv?.insertCSS) return;
    const stripScroll = (): void => {
      void wv.insertCSS?.(
        'html,body{overflow:hidden!important;scrollbar-width:none!important;-ms-overflow-style:none!important}' +
          '*::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}',
      );
    };
    wv.addEventListener('dom-ready', stripScroll);
    wv.addEventListener('did-navigate-in-page', stripScroll);
    return () => {
      wv.removeEventListener('dom-ready', stripScroll);
      wv.removeEventListener('did-navigate-in-page', stripScroll);
    };
  }, []);

  useFitText(tabsRef, styles.tab, wide, 0.72, lang);

  return (
    <>
      <div className={styles.body} style={{ top, height }}>
        {/* 텍스프리 소개 (intro): the static two-page info carousel. */}
        {tab === 'intro' && (
          <TaxRefundInfo lang={lang} variant={variant} onGoToWebview={() => onTab('refund')} />
        )}

        {/* 세금 환급 신청 (refund): the live tax-free webview — always mounted to pre-warm */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            ['--embed-scale' as string]: Math.min(1, height / EMBED_HEIGHT),
            visibility: tab === 'refund' ? 'visible' : 'hidden',
            pointerEvents: tab === 'refund' ? 'auto' : 'none',
          }}
        >
          {/* eslint-disable-next-line react/no-unknown-property */}
          <webview
            ref={webviewRef}
            src={taxfreeUrl(kioskId)}
            partition="persist:embeds"
            className={`${styles.embed} ${nativeEmbed ? styles.embedNative : ''}`}
          />
        </div>

        {tab === 'merchant' && <MerchantTab lang={lang} variant={variant} />}
      </div>

      <div ref={tabsRef} className={lowReach ? `${styles.tabs} ${styles.tabsLow}` : styles.tabs}>
        {TABS.map(({ id, key }) => (
          <button
            key={id}
            type="button"
            className={`${styles.tab} ${wide ? styles.tabLong : ''} ${tab === id ? styles.tabSelected : id === 'refund' ? styles.tabRefund : ''}`}
            onClick={() => {
              onTab(id);
              if (!tabClips) return;
              void window.api.kiosk.setScreen(
                id === 'merchant'
                  ? 'taxfree_merchant'
                  : id === 'refund'
                    ? 'taxfree_refund'
                    : 'taxfree',
              );
            }}
          >
            {t(key, lang)}
          </button>
        ))}
      </div>
    </>
  );
}
