import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useLang } from '@renderer/lib/i18n';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import styles from '@layouts/components/shops/ShopList.module.css';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import { INSADONG_LISTS, type InsadongListId } from './insadongLists';

interface InsadongListScreenProps {
  screen: InsadongListId;
  controller: KioskController;
}

/** 뭐먹지 / 뭐사지 / 숙박 / 미술관 / 도와줘 · 화장실 — the shared ShopList in the 인사동 chrome. */
export function InsadongListScreen({ screen, controller }: InsadongListScreenProps): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const goHome = (): void => controller.navigate('home', 'Back');
  const noImage = iconUrl('noimage');
  const { title, baseCategory, detailLabel, clip, ...options } = INSADONG_LISTS[screen];

  const openDetail = (shop: Shop): void => {
    setDetail(shopDetailItem(shop, lang, screen, title, noImage));
    controller.navigate('detail', detailLabel ?? `${title} 상세`);
  };

  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      <InsadongHeader title={title} onHome={goHome} />

      <ShopList
        {...options}
        screen={clip ?? screen}
        baseCategory={baseCategory}
        noImage={noImage}
        onOpen={openDetail}
      />

      <InsadongLeftNav onHome={goHome} />
    </>
  );
}
