import iconMarker from '@renderer/assets/photos/insadong/ai/icon-marker.png';
import iconAlarm from '@renderer/assets/photos/insadong/ai/icon-alarm.png';
import iconPhone from '@renderer/assets/photos/insadong/ai/icon-phone.png';
import iconNaver from '@renderer/assets/photos/insadong/ai/icon-naver.png';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import qrImg from '@renderer/assets/photos/insadong/ai/detail-qr.png';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { padImages } from '@renderer/lib/shops';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { ImageLightbox } from '../ImageLightbox';
import styles from './SpotDetailCard.module.css';
import { RatingStar } from '@layouts/components/RatingStar';

/** Normalised data for the shared 상세 card. */
export interface SpotDetailData {
  name: string;
  category: string;
  /** Up to 4 photos. */
  photos: string[];
  address: string;
  /** One line per row (e.g. hours + breaktime). */
  hours: string[];
  phone: string;
  description: string;
  tags: string;
  rating: string;
  instagram: string;
  blog: string;
  /**
   * 인사동 리뉴얼 7516:74320 / 74334 — "<이 키오스크>에서 1.6 km" plus the 도보 pill.
   * Both come from the shop's witteria `route`; omitted together when the row
   * carries none, so no placeholder distance is ever shown.
   */
  originName?: string;
  distanceKm?: number | null;
  walkMin?: number | null;
  /**
   * 7537:81399 — the 145px code the frame drops on the right of the 도보 pill.
   * Same direction-fe "save to phone" link 제주 puts in its 가는 방법 panel; the
   * page builds it (it needs the language) and passes the URL down so this card
   * stays presentational. Null when the row carries no shopId.
   */
  saveQrUrl?: string | null;
}

/** One-colour line art, painted in the site's main colour. */
function InfoIcon({ src }: { src: string }): JSX.Element {
  return <span className={styles.infoIcon} style={{ maskImage: `url("${src}")` }} />;
}

interface SpotDetailCardProps {
  data: SpotDetailData;
  /** Extra class on the positioned shell, so a page can shift the card. */
  className?: string;
  /** Drawn above the name, 631 tall (오산>여기는오색시장-01-2 7862:44961). */
  map?: ReactNode;
  /** The ways to get there under the description, in place of the 거리 + 도보 pair. */
  directions?: ReactNode;
  /** Under the card, scrolling with it (the course's 다음 장소). */
  after?: ReactNode;
  /** Stands in for a missing photo. Default: 인사동's. */
  noImage?: string;
  /** `--detail-*` values for SpotDetailCard.module.css. */
  vars?: CSSProperties;
}

/**
 * The 상세 of 인사동, 혜화 and 오색시장: photos, address · hours · phone with the QR, description and
 * reviews. The card is as tall as what it holds, and scrolls between the header and the promo.
 */
export function SpotDetailCard({
  data,
  className,
  map,
  directions,
  after,
  noImage = iconUrl('noimage'),
  vars,
}: SpotDetailCardProps): JSX.Element {
  const lang = useLang();
  // Real photos drive the lightbox; the grid is padded to 4 with the no-image
  // icon like the cards so the 2×2 layout always holds its shape.
  /* A URL the API lists can still 404. One that fails to load is dropped, so its cell takes the
     no-image plate and the lightbox never opens on a broken file. */
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());
  const realPhotos = (data.photos ?? []).filter((src) => src && !broken.has(src));
  const photos = padImages(realPhotos, noImage, 4);
  // `str` guards every field this card calls a string method on. detailStore is
  // written from a dozen screens and its fields are typed `string`, but shop
  // rows can carry a null address (see main/services/normalizeShop.ts) — before
  // this, `data.address.trim()` threw and blanked the whole detail page for the
  // five 뭐먹지 shops at 오색시장 with no address.
  const str = (v: string | null | undefined): string => (typeof v === 'string' ? v : '');
  const hours = (data.hours ?? []).filter((h) => str(h).trim());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  // The QR encodes the shop's Naver link (blog field); static art when absent.
  const qrLink = /^https?:\/\//i.test(str(data.blog)) ? data.blog : null;
  // Real Naver rating — stars are derived from it; hidden when there is none.
  const ratingValue = parseFloat(str(data.rating));
  const hasRating = Number.isFinite(ratingValue) && ratingValue > 0;
  const filledStars = Math.round(ratingValue);
  /* 7516:74320 — only drawn when the route actually carries a distance. */
  const km = typeof data.distanceKm === 'number' && data.distanceKm > 0 ? data.distanceKm : null;
  const walkMin =
    typeof data.walkMin === 'number' && data.walkMin > 0 ? Math.round(data.walkMin) : null;
  /* 7516:74354 adds Instagram and blog counts beside 네이버. Insadong rows carry
     neither today (the shops API has naverRating/naverLink and nothing else), so
     each is gated on its own field rather than printing the frame's dummy
     "#127K" / "블로그 리뷰 1,502개". */
  const igText = str(data.instagram).trim();
  const blogText = /^https?:\/\//i.test(str(data.blog)) ? '' : str(data.blog).trim();

  return (
    <div className={className ? `${styles.content} ${className}` : styles.content} style={vars}>
      <div className={styles.card}>
        {map && <div className={styles.map}>{map}</div>}

        {/* Title + gallery */}
        <div className={styles.head}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{data.name}</h2>
            {str(data.category).trim() && (
              <span className={styles.cat}>
                <span className={styles.dot} />
                {data.category}
              </span>
            )}
          </div>
          <div className={styles.gallery}>
            {photos.map((src, i) => {
              const isReal = i < realPhotos.length;
              return (
                <div
                  key={i}
                  className={styles.galleryCell}
                  data-clickable={isReal ? 'true' : undefined}
                  onClick={isReal ? () => setLightboxIndex(i) : undefined}
                >
                  <img
                    className={styles.galleryImg}
                    src={src}
                    alt=""
                    draggable={false}
                    onError={isReal ? () => setBroken((prev) => new Set(prev).add(src)) : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.divider} />

        {/* Address / hours / phone + QR — each row (icon + text) is hidden when
            its field has no data, so no stray icon sits next to an empty value. */}
        <div className={styles.info}>
          <div className={styles.infoCol}>
            {str(data.address).trim() && (
              <div className={styles.infoRow}>
                <InfoIcon src={iconMarker} />
                <span className={styles.infoText}>{data.address}</span>
              </div>
            )}
            {hours.length > 0 && (
              <div className={styles.infoRow}>
                <InfoIcon src={iconAlarm} />
                <div className={styles.infoTextCol}>
                  {hours.map((h) => (
                    <span key={h} className={styles.infoText}>
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {str(data.phone).trim() && (
              <div className={styles.infoRow}>
                <InfoIcon src={iconPhone} />
                <span className={styles.infoText}>{data.phone}</span>
              </div>
            )}
          </div>
          <div className={styles.qr}>
            {qrLink ? (
              <QRCodeSVG value={qrLink} level="M" style={{ width: '100%', height: '100%' }} />
            ) : (
              <img className={styles.qrImg} src={qrImg} alt="QR" draggable={false} />
            )}
          </div>
        </div>

        <div className={styles.divider} />

        {/* Description + tags */}
        <p className={styles.desc}>{data.description}</p>
        <p className={styles.descTags}>{data.tags}</p>

        {/* 거리 + 도보 — the renewal's new pair, both route-driven. */}
        {directions ? (
          <>
            <div className={styles.divider} />
            {directions}
          </>
        ) : (
          km !== null && (
            <>
              <div className={styles.divider} />
              <p className={styles.distance}>
                {/* In the visitor's language — the Korean "{place}에서" was printed
                  in every language. */}
                {data.originName
                  ? ui('distanceFrom', lang)
                      .replace('{place}', data.originName)
                      .replace('{km}', km.toFixed(1))
                  : `${km.toFixed(1)} km`}
              </p>
              {walkMin !== null && (
                <div className={styles.walkPill}>
                  <span className={styles.walkGlyph} aria-hidden="true">
                    🚶
                  </span>
                  <span className={styles.walkMode}>{ui('walkMode', lang)}</span>
                  <span className={styles.walkTime}>
                    {ui('walkAbout', lang).replace('{n}', String(walkMin))}
                  </span>
                  {data.saveQrUrl && (
                    <span className={styles.walkQr}>
                      <QRCodeSVG
                        value={data.saveQrUrl}
                        level="L"
                        bgColor="#ffffff"
                        fgColor="#000000"
                        style={{ width: '100%', height: '100%', display: 'block' }}
                      />
                    </span>
                  )}
                </div>
              )}
            </>
          )
        )}

        {/* 네이버 · 인스타그램 · 블로그 — each shown only where the row has data.
            The Naver logo goes with the rating: without one, a bare logo read as
            a broken review. A row with nothing to show (and its divider) is
            left off entirely. Same rule as 제주. */}
        {(hasRating || igText || blogText) && (
          <>
            <div className={styles.divider} />
            <div className={styles.ratings}>
              {hasRating && (
                <div className={styles.ratingItem}>
                  <img className={styles.ratingIcon} src={iconNaver} alt="" draggable={false} />
                  <span className={styles.stars}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <RatingStar className={styles.star} key={i} filled={i < filledStars} />
                    ))}
                  </span>
                  <span className={styles.ratingText}>{data.rating}</span>
                </div>
              )}
              {igText && (
                <>
                  {hasRating && <span className={styles.ratingSepLine} />}
                  <div className={styles.ratingItem}>
                    <span className={styles.ratingText}>{igText}</span>
                  </div>
                </>
              )}
              {blogText && (
                <>
                  {(hasRating || igText) && <span className={styles.ratingSepLine} />}
                  <div className={styles.ratingItem}>
                    <span className={styles.ratingText}>{blogText}</span>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {after && <div className={styles.after}>{after}</div>}

      {lightboxIndex !== null && (
        <ImageLightbox
          images={realPhotos}
          initialIndex={lightboxIndex}
          accent="var(--kiosk-primary)"
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}
