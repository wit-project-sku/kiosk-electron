import type { CSSProperties } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useLang } from '@renderer/lib/i18n';
import { palaceCategory } from '@renderer/lib/palace';
import { useDetailStore } from '@renderer/store/detailStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { PALACES } from '@renderer/data/palaces.generated';
import { pickText } from '@renderer/data/types';
import { PALACE_PHOTOS } from '@renderer/assets/photos/insadong/palace/halls';
import { padImages } from '@renderer/lib/shops';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongAiDetail.module.css';
import { PlaceList } from '@layouts/components/shops/PlaceList';

interface InsadongPalaceProps {
  controller: KioskController;
  debug?: boolean;
}

/** The list ends 40 above the 573 promo. */
const ABOVE_BANNER = { '--list-foot': '613px' } as CSSProperties;

const photosOf = (palace: number): string[] => {
  const photos = PALACE_PHOTOS[palace];
  return photos ? [photos.main, ...photos.thumbs].filter(Boolean) : [];
};

/**
 * 고궁안내 — Figma 7553:57278.
 *
 * The same card row as 뭐먹지 / 뭐사지 (name, category, address, one-line
 * description, two photos) with no consonant index and no category
 * tabs. Tapping a card opens the shared spot detail (7553:57198).
 */
export function InsadongPalace({ controller }: InsadongPalaceProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* The standing layout carries the promo like every other content screen;
     ♿ drops it, same as 인사 소개 and 택스리펀. */
  const banner = useRotatingBanner();
  const showBanner = !lowReach && !!banner;
  const goHome = (): void => controller.navigate('home', 'Back');
  const setDetail = useDetailStore((s) => s.setItem);
  const cat = palaceCategory(lang);
  const noImg = iconUrl('noimage');

  const openDetail = (i: number): void => {
    const p = PALACES[i]!;
    setDetail({
      from: controller.screen,
      title: '고궁안내',
      palaceIndex: i,
      name: pickText(p.name, lang),
      category: cat,
      photos: padImages(photosOf(i), noImg, 4),
      address: pickText(p.address, lang),
      hours: [pickText(p.hours, lang), pickText(p.admission, lang).replace(/\s*\n+\s*/g, ' ')]
        .filter(Boolean)
        .join('\n'),
      phone: p.phone,
      description: pickText(p.info, lang).replace(/\s*\n+\s*/g, ' '),
      tags: pickText(p.hashtag, lang),
      rating: '',
      instagram: '',
      blogReviews: '',
    });
    controller.navigate('detail', '고궁안내 상세');
  };

  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      <InsadongHeader title="고궁안내" onHome={goHome} />

      <PlaceList
        rows={PALACES.map((p, i) => ({
          key: i,
          name: pickText(p.name, lang),
          category: cat,
          address: pickText(p.address, lang),
          line: pickText(p.info, lang).replace(/\s*\n+\s*/g, ' '),
          photos: padImages(photosOf(i), noImg, 2),
          onOpen: () => openDetail(i),
        }))}
        vars={showBanner ? ABOVE_BANNER : undefined}
      />

      {showBanner && (
        <button type="button" className={styles.banner} onClick={() => controller.startPhoto()} aria-label="가상 한복 체험">
          <img src={banner} alt="" draggable={false} />
        </button>
      )}

      <InsadongLeftNav onHome={goHome} />
    </>
  );
}
