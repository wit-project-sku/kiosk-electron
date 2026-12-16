/**
 * 상세 for every 롯데 list (Figma 뭐먹지-상세): name · category, photos, location / hours / phone,
 * introduction and tags. Facts we do not have yet simply do not draw.
 *
 * Beside the facts, the QRs — each only when the server gives its link, as on 제주's 상세: the
 * shop's Naver link (lotteShopLink) and its homepage. With neither, no QR is drawn.
 *
 * A photo opens the shared lightbox on itself (swipe · pinch), as on 제주's 상세
 * (JejuSpotDetailCard); the no-image fillers do not.
 *
 * 롯데 시설안내's 상세 (롯데시네마 홍대점(화장실) 100:419 ~ 100:1597, 2026-12-07) is the 인사동 도와줘's:
 * the facts it has and the introduction, no QR and no tags. Its photo row is every 상세's four slots,
 * padded with the no-image art, as 화성 · 오산's 상세 draw it (2026-12-10).
 * Its line under the title is the list's.
 */
import { useEffect, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { screenTitle } from '@renderer/lib/i18n';
import type { Lang } from '@renderer/lib/i18n';
import { ImageLightbox } from '../components/ImageLightbox';
import { LottePageFrame } from './LottePageFrame';
import { LotteQr } from './LotteQr';
import { listSubtitle } from './LotteListScreen';
import { lotteTitle, tc } from './lotteCopy';
import { lt } from './lotteText';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { LotteIndoorDirections } from './LotteIndoorDirections';
import c from './lotteContent.module.css';

const PHOTO_SLOTS = 4;

type Text = Partial<Record<Lang, string>>;
const pick = (m: Text, lang: Lang): string => m[lang] ?? m.en ?? m.ko ?? '';
/**
 * Caption under the shop's own QR. "매장 정보 · 가는 길" until the 건물 안 길안내 got its own QR
 * (LotteIndoorDirections, 2026-12-16 hand-off): the way now lives there, so this one is the info.
 */
const MAP_QR: Text = {
  ko: '매장 정보', en: 'Store info', ja: '店舗情報', zh: '店铺信息',
  vi: 'Thông tin cửa hàng', th: 'ข้อมูลร้าน', ru: 'О магазине', id: 'Info toko',
};
const HOMEPAGE_QR: Text = {
  ko: '홈페이지', en: 'Website', ja: 'ホームページ', zh: '官网', vi: 'Trang web', th: 'เว็บไซต์', ru: 'Сайт', id: 'Situs web',
};
const isUrl = (v: string | undefined): v is string => !!v && /^https?:\/\//i.test(v);

const VOICE_ABOUT = ['lotte.about.detail'] as const;
/** 시설 상세 has no QR, so not the 매장 상세's line (lotte.spot.detail) that points at one. */
const VOICE_HELP = ['lotte.help.detail'] as const;

export function LotteDetail({ controller }: { controller: KioskController }): JSX.Element {
  const item = useDetailStore((s) => s.item);
  const lang = useLanguageStore((s) => s.currentLanguage);
  const goBack = (): void => controller.navigate(item?.from ?? 'home', '뒤로');
  const from = item?.from;
  useEffect(() => {
    if (from) void window.api.kiosk.setScreen(`${from}_detail`);
  }, [from]);
  // 매장 상세 is the route's own intro (lotteVoice); 여기는 롯데's and 시설안내's 상세 have their own lines.
  useVoiceIntro(from === 'about' ? VOICE_ABOUT : from === 'help' ? VOICE_HELP : null);
  /** The photo the lightbox is open on (an index into the real photos), or null. */
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  if (!item) {
    return (
      <LottePageFrame controller={controller} title="상세" showBanner={false} onBack={goBack}>
        <div className={c.body}>
          <div className={c.empty}>{tc('Detail_Empty', lang)}</div>
        </div>
      </LottePageFrame>
    );
  }

  const noImage = lotteIconUrl('noimage') ?? '';
  /* Real photos drive the lightbox and the tap targets; the row is always its four slots, padded
     with the no-image art — a 시설 too (화성 · 오산's 상세, padImages(…, 4)). */
  const facility = item.from === 'help';
  const realPhotos = item.photos.filter(Boolean).slice(0, PHOTO_SLOTS);
  const photos = Array.from({ length: PHOTO_SLOTS }, (_, i) => realPhotos[i] ?? noImage);
  /* Icon rows; the sheet's Floor / Open&closeTime / Tel name each icon for a screen reader.
     The pin is the outlined marker-02 (52:9 · 100:455), like the clock and phone; the filled
     ico-location belongs to the header's 지점명. */
  const rows: ReadonlyArray<readonly [string, string, string]> = (
    [
      ['ico-marker', item.address, lt('Floor', lang, '층')],
      ['ico-alarm', item.hours, lt('Open&closeTime', lang, '영업 시간')],
      ['ico-phone', item.phone, lt('Tel', lang, '전화번호')],
    ] as const
  ).filter((r) => !!r[1]);

  return (
    <LottePageFrame
      controller={controller}
      title={`${lotteTitle(item.title, lang)} > ${screenTitle('상세', lang)}`}
      subtitle={facility ? listSubtitle('help', lang, controller.kioskId) : tc('Detail_Subtitle', lang)}
      bannerFallback="banner-detail"
      onBack={goBack}
    >
      <div className={c.detailCard}>
        <div className={c.detailTop}>
          <h2 className={c.detailTitle}>{item.name}</h2>
          {item.category && <span className={c.detailTag}>{item.category}</span>}
        </div>
        <div className={c.detailPhotos}>
          {photos.map((src, i) => (
            <button
              key={`${src}${i}`}
              type="button"
              className={c.detailPhoto}
              onClick={realPhotos[i] ? () => setLightboxIndex(i) : undefined}
              disabled={!realPhotos[i]}
              aria-label={`사진 ${i + 1}`}
            >
              <img src={src} alt="" draggable={false} />
            </button>
          ))}
        </div>
        <div className={c.detailInfo}>
          <div className={c.detailFacts}>
            {rows.map(([icon, v, label]) => (
              <div key={icon} className={c.detailFact}>
                {lotteIconUrl(icon) && <img src={lotteIconUrl(icon)} alt={label} draggable={false} />}
                <span>{v}</span>
              </div>
            ))}
          </div>
          {!facility && (isUrl(item.homepageUrl) || isUrl(item.blogReviews)) && (
            <div className={c.detailQrs}>
              {isUrl(item.homepageUrl) && (
                <div className={c.detailQr}>
                  <LotteQr value={item.homepageUrl} />
                  <span>{pick(HOMEPAGE_QR, lang)}</span>
                </div>
              )}
              {isUrl(item.blogReviews) && (
                <div className={c.detailQr}>
                  <LotteQr value={item.blogReviews} />
                  <span>{pick(MAP_QR, lang)}</span>
                </div>
              )}
            </div>
          )}
        </div>
        {item.description && <p className={c.detailText}>{item.description}</p>}
        {item.tags && !facility && <p className={c.detailTags}>{item.tags}</p>}
        {!facility && (
          <LotteIndoorDirections
            indoor={item.route?.indoor}
            shopName={item.name}
            shopId={item.shopId}
            from={item.from}
            kioskId={controller.kioskId}
            lang={lang as Lang}
          />
        )}
      </div>
      {lightboxIndex !== null && (
        <ImageLightbox
          images={realPhotos}
          initialIndex={lightboxIndex}
          accent="#DA291C"
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </LottePageFrame>
  );
}
