/**
 * 제주 TAX-FREE — Figma node 6212:57255 (제주>TAXFREE-01).
 *
 * Three tabs over one 1820×2290 panel, the same shape as Osan and 화성 because
 * it is the same service:
 *   세금 환급 신청       the linktaxfree web app, in a <webview>
 *   텍스프리 소개         two artwork pages with drawn chevrons — THIS frame
 *   텍스프리 가맹점 신청   one artwork page
 *
 * The panel this frame draws (Rectangle 4226 + the 텍스프리 소개 table + 환급
 * 절차 steps) is pixel-identical to the artwork already shipped at exactly
 * 1820×2290, so it is rendered as that image rather than re-authored in blue
 * CSS that would drift from the other locations — see taxFreePages.ts. Only the
 * chrome around it is Jeju's: header, orange tabs, left nav, banner.
 *
 * The frame squashes its header instance to 585 and re-draws the subtitle at
 * y578 as a loose group; the shared JejuHeader keeps its canonical 700 with the
 * subtitle at y559, which lands 45px above the panel instead of 26px. Nothing
 * else in the frame moves, so the shared chrome is used as-is.
 */
import { useEffect, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { sheetText, t } from '@renderer/lib/loc';
import { trackEvent } from '@renderer/lib/analytics';
import { taxfreeUrl } from '@shared/constants/webEmbeds';
import { taxFreePageImg, preloadTaxFreePages } from '../components/taxFreePages';
import type { TaxfreeVariant } from '../components/taxFreePages';
import { useHideEmbedScrollbars } from '../components/useHideEmbedScrollbars';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { JejuPageFrame } from './JejuPageFrame';
import { belowModeBar } from './lowReach';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import styles from './JejuTaxFree.module.css';

type TabId = 'refund' | 'intro' | 'merchant';

/** Voice intro per tab — 세금 환급 is a remote page, so only its entry line plays. */
const VOICE_INTROS: Record<TabId, readonly string[]> = {
  refund: ['jeju.taxfree.refund', 'global.web.exit'],
  intro: ['jeju.taxfree.about'],
  merchant: ['jeju.taxfree.merchant'],
};

/** Tabs in frame order (6212:57353 / 57356 / 57359) with their sheet keys. */
const TABS: ReadonlyArray<{ id: TabId; key: string }> = [
  { id: 'refund', key: 'Taxfree_Apply' },
  { id: 'intro', key: 'Taxfree_Introduce' },
  { id: 'merchant', key: 'Taxfree_Enroll' },
];

/**
 * The frame's own subtitle copy (6212:57363). Authored here rather than through
 * TITLE_KEYS: 'TAX-FREE' maps to SubHeader_TaxFree, which is a two-line string
 * about preparing receipts — different copy, and two lines in a 60px single-row
 * slot. It is also a title id shared with the other three locations, so an
 * override there would change their pages too.
 */
/**
 * The frame's own subtitle copy (6212:57363), now the FALLBACK behind the
 * sheet's `Taxfree_header1` — which holds the same sentence in all eight
 * languages and was going unread.
 *
 * Still not `SubHeader_TaxFree`: that key is two lines about preparing receipts,
 * shared with the other three locations, and would change their pages too.
 */
/** The 가맹점 tab's own line — fallback behind `Taxfree_header2`. */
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

const SUBTITLE = {
  ko: '텍스리펀드 서비스를 통해 텍스를 환급해가세요',
  en: 'Get your tax refunded with the Tax Refund service',
  ja: 'タックスリファンドで税金の払い戻しを受けましょう',
  zh: '通过退税服务领取您的退税款',
  vi: 'Nhận hoàn thuế qua dịch vụ Tax Refund',
  th: 'รับคืนภาษีผ่านบริการ Tax Refund',
  ru: 'Получите возврат налога через сервис Tax Refund',
  id: 'Dapatkan pengembalian pajak lewat layanan Tax Refund',
};

interface Props {
  controller: KioskController;
}

/**
 * 제주공항's 가맹점 신청 page must name WIT GLOBAL INC., not 인사동전통문화보존회.
 *
 * This is NOT a default — it is the whole reason `taxFreePageImg` takes a
 * variant. Drop it and the tab silently prints Insadong's 02-737-7890 to every
 * shop owner at Jeju airport, in every language, with nothing failing.
 *
 * Only tab3 is affected; 소개 (tab1-p1/p2) explains the national scheme and
 * resolves to the shared artwork for every location.
 */
const VARIANT: TaxfreeVariant = 'wit';

export function JejuTaxFree({ controller }: Props): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const [tab, setTab] = useState<TabId>('refund');
  useVoiceIntro(VOICE_INTROS[tab]);
  const lowReach = useAccessibilityStore((st) => st.lowReach);
  // 소개 is two pages, flipped by the chevrons drawn into the artwork.
  const [introPage, setIntroPage] = useState(0);

  const webviewRef = useRef<HTMLElement | null>(null);
  useHideEmbedScrollbars(webviewRef);

  useEffect(() => preloadTaxFreePages(lang, VARIANT), [lang]);

  const p1 = taxFreePageImg('tab1-p1', lang, VARIANT);
  const p2 = taxFreePageImg('tab1-p2', lang, VARIANT);
  const merchant = taxFreePageImg('tab3', lang, VARIANT);

  const select = (id: TabId): void => {
    trackEvent({
      name: 'button_clicked',
      payload: { screen: 'taxfree', tab: id, kioskId: controller.kioskId },
    });
    setTab(id);
    if (id === 'intro') setIntroPage(0);
    /* 재생조건: 가맹점 안내 → TaxFree-4, 리펀드 진행 → TaxFree-2 (the 환급신청 tab,
       where the refund is carried out). 소개 has no clip of its own and keeps the
       entry clip. -3 (처리 완료) happens inside the embedded refund app, which the
       kiosk cannot observe. See videoMap. */
    void window.api.kiosk.setScreen(
      id === 'merchant' ? 'taxfree_merchant' : id === 'refund' ? 'taxfree_refund' : 'taxfree',
    );
  };

  return (
    <JejuPageFrame
      controller={controller}
      title="TAX-FREE"
      /* Per TAB: the 가맹점 tab is about signing a shop up, not about a
         traveller's refund, and the sheet carries its own line for it
         (Taxfree_header2, 8/8). The other two keep the refund subtitle. */
      subtitle={
        tab === 'merchant'
          ? sheetText('Taxfree_header2', lang, MERCHANT_SUBTITLE)
          : sheetText('Taxfree_header1', lang, SUBTITLE)
      }
      bannerFallback="banner-detail"
      onBack={() => controller.navigate('home', '뒤로')}
      /* ♿ (7058:20102): header 21px under the bar (the frame's y167), body
         unshifted — the panel and tab row carry their own low-reach tops.
         No lowReachBarBanner, so the promo drops out, as the frame draws. */
      lowReachModeBar
      lowReachShift={belowModeBar(21)}
    >
      <div className={`${styles.panel} ${lowReach ? styles.panelLow : ''}`}>
        {/* The refund web app stays mounted so it is warm the first time the
            tab is opened; hidden rather than unmounted for the same reason. */}
        <div
          className={styles.layer}
          style={{
            visibility: tab === 'refund' ? 'visible' : 'hidden',
            pointerEvents: tab === 'refund' ? 'auto' : 'none',
          }}
        >
          {/* `partition` keeps every embedded site in one persistent session. */}
          {/* eslint-disable-next-line react/no-unknown-property */}
          <webview ref={webviewRef} src={taxfreeUrl(controller.kioskId)} partition="persist:embeds" className={styles.embed} />
        </div>

        {tab === 'intro' && (
          <>
            <div className={`${styles.layer} ${introPage === 0 ? styles.pageOn : styles.pageOff}`}>
              {p1 && <img src={p1} alt="" className={styles.pageImg} draggable={false} />}
              {/* Over the ">" drawn at the panel's right edge (6212:57309). */}
              <button
                type="button"
                className={`${styles.navHotspot} ${styles.navRight}`}
                onClick={() => setIntroPage(1)}
                aria-label="다음"
              />
            </div>
            <div className={`${styles.layer} ${introPage === 1 ? styles.pageOn : styles.pageOff}`}>
              {p2 && <img src={p2} alt="" className={styles.pageImg} draggable={false} />}
              <button
                type="button"
                className={`${styles.navHotspot} ${styles.navLeft}`}
                onClick={() => setIntroPage(0)}
                aria-label="이전"
              />
              {/* Over page 2's "세금 환급 신청하러 가기" CTA. */}
              <button
                type="button"
                className={styles.applyHotspot}
                onClick={() => select('refund')}
                aria-label="세금 환급 신청"
              />
            </div>
          </>
        )}

        {tab === 'merchant' && (
          <div className={styles.layer}>
            {merchant && <img src={merchant} alt="" className={styles.pageImg} draggable={false} />}
          </div>
        )}
      </div>

      <div className={`${styles.tabs} ${lowReach ? styles.tabsLow : ''}`}>
        {TABS.map(({ id, key }) => (
          <button
            key={id}
            type="button"
            className={`${styles.tab} ${tab === id ? styles.tabSelected : ''}`}
            onClick={() => select(id)}
          >
            {t(key, lang)}
          </button>
        ))}
      </div>
    </JejuPageFrame>
  );
}
