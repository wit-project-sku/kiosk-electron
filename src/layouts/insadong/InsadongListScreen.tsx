import type { KioskController } from '@renderer/hooks/useKioskController';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useLang } from '@renderer/lib/i18n';
import { SCREEN_BASE_CATEGORY } from '@renderer/lib/shops';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import { ShopList } from '@layouts/components/shops/ShopList';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';
import styles from '@layouts/components/shops/ShopList.module.css';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';

interface InsadongListScreenProps {
  /** Header title (Korean id; localized by the header). */
  title: string;
  controller: KioskController;
}

/** 뭐먹지 / 뭐사지 / 숙박 — the shared ShopList in the 인사동 chrome. 숙박 drops the 초성 row. */
export function InsadongListScreen({ title, controller }: InsadongListScreenProps): JSX.Element {
  const lang = useLang();
  const setDetail = useDetailStore((s) => s.setItem);
  const goHome = (): void => controller.navigate('home', 'Back');
  const noImage = iconUrl('noimage');

  const openDetail = (shop: Shop): void => {
    setDetail(shopDetailItem(shop, lang, controller.screen, title, noImage));
    controller.navigate('detail', `${title} 상세`);
  };

  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      <InsadongHeader title={title} onHome={goHome} />

      <ShopList
        screen={controller.screen}
        baseCategory={SCREEN_BASE_CATEGORY[controller.screen] ?? ''}
        initials={controller.screen !== 'lodging'}
        noImage={noImage}
        onOpen={openDetail}
      />

      <InsadongLeftNav onHome={goHome} />
    </>
  );
}
