/**
 * 오늘의 상점 board of a home's 공지 card — Figma 오산>홈 7812:106458, frame 7865:49269 (board) and
 * group 7865:49252 (상점 정보 더보기). Shared by 오색시장 and 혜화.
 *
 * One row of 상점명 / 카테고리 / 위치 / 현황 under a rule, showing a real shop — ONE per day, picked
 * deterministically from the site's own catalogue so the board stays put while a visitor reads it
 * and changes overnight. 현황 is computed from the shop's `openTime` (shopOpenNow).
 *
 * Positioned in the home's frame coordinates (1 CSS px = 1 Figma px).
 */
import { useMemo } from 'react';
import { pick, type Lang } from '@renderer/lib/i18n';
import {
  pickDailyShop,
  shopAddress,
  shopCategoryLabel,
  shopName,
  shopOpenNow,
} from '@renderer/lib/shops';
import { useShopStore } from '@renderer/store/shopStore';
import type { Shop } from '@shared/types/shop';
import { NoticeBoard } from './notice/NoticeBoard';
import styles from './ShopBoard.module.css';

interface ShopBoardProps {
  /** witteria `baseCategoryKr` values the pick draws from. Pass a stable array. */
  baseCategories: readonly string[];
  lang: Lang;
  /** The home clock — re-picks at midnight and re-reads 현황 as it ticks. */
  now: Date;
  /** Barrier-free home: the board moves down into the notice card (Figma 7894:57182). */
  low?: boolean;
  /** Opens the shop's 상세. Without it the board and 더보기 are drawn but inert. */
  onOpen?: (shop: Shop) => void;
}

const TITLE = {
  ko: '오늘의 상점',
  en: "Today's Shop",
  ja: '今日のお店',
  zh: '今日店铺',
  vi: 'Cửa hàng hôm nay',
  th: 'ร้านค้าวันนี้',
  ru: 'Магазин дня',
  id: 'Toko Hari Ini',
};
const HEAD_NAME = {
  ko: '상점명',
  en: 'Shop',
  ja: '店名',
  zh: '店名',
  vi: 'Tên cửa hàng',
  th: 'ชื่อร้าน',
  ru: 'Название',
  id: 'Nama toko',
};
const HEAD_CATEGORY = {
  ko: '카테고리',
  en: 'Category',
  ja: 'カテゴリー',
  zh: '类别',
  vi: 'Danh mục',
  th: 'หมวดหมู่',
  ru: 'Категория',
  id: 'Kategori',
};
const HEAD_LOCATION = {
  ko: '위치',
  en: 'Location',
  ja: '場所',
  zh: '位置',
  vi: 'Vị trí',
  th: 'ที่ตั้ง',
  ru: 'Адрес',
  id: 'Lokasi',
};
const HEAD_STATUS = {
  ko: '현황',
  en: 'Status',
  ja: '状況',
  zh: '状态',
  vi: 'Trạng thái',
  th: 'สถานะ',
  ru: 'Статус',
  id: 'Status',
};
const OPEN = {
  ko: '영업중',
  en: 'Open',
  ja: '営業中',
  zh: '营业中',
  vi: 'Mở cửa',
  th: 'เปิดอยู่',
  ru: 'Открыто',
  id: 'Buka',
};
const CLOSED = {
  ko: '영업종료',
  en: 'Closed',
  ja: '営業時間外',
  zh: '已打烊',
  vi: 'Đóng cửa',
  th: 'ปิดแล้ว',
  ru: 'Закрыто',
  id: 'Tutup',
};
const MORE = {
  ko: '상점 정보 더보기',
  en: 'More shop info',
  ja: 'お店の情報をもっと見る',
  zh: '查看更多店铺信息',
  vi: 'Xem thêm thông tin cửa hàng',
  th: 'ดูข้อมูลร้านค้าเพิ่มเติม',
  ru: 'Подробнее о магазине',
  id: 'Info toko selengkapnya',
};

const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function ShopBoard({
  baseCategories,
  lang,
  now,
  low = false,
  onOpen,
}: ShopBoardProps): JSX.Element {
  const shops = useShopStore((s) => s.shops);

  const day = dayKey(now);
  const shop = useMemo(
    () =>
      pickDailyShop(
        shops.filter((s) => baseCategories.includes(s.baseCategoryKr ?? '') && shopName(s, 'ko')),
        now,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-pick per DAY, not per clock tick
    [shops, baseCategories, day],
  );
  const isOpen = shop ? shopOpenNow(shop.openTime, now) : null;
  const open = shop && onOpen ? (): void => onOpen(shop) : undefined;

  const wide = lang !== 'ko';
  const value = (text: string): string => text || '-';

  return (
    <NoticeBoard
      label={pick(TITLE, lang)}
      onOpen={open}
      moreText={pick(MORE, lang)}
      low={low}
      className={`${wide ? styles.boardWide : ''} ${low ? styles.boardLow : ''}`}
    >
      <p className={styles.title}>{pick(TITLE, lang)}</p>
      <div className={styles.rule} />

      <span className={`${styles.head} ${styles.colName}`}>{pick(HEAD_NAME, lang)}</span>
      <span className={`${styles.head} ${styles.colCategory}`}>{pick(HEAD_CATEGORY, lang)}</span>
      <span className={`${styles.head} ${styles.colLocation}`}>{pick(HEAD_LOCATION, lang)}</span>
      <span className={`${styles.head} ${styles.colStatus}`}>{pick(HEAD_STATUS, lang)}</span>

      <span className={`${styles.value} ${styles.colName}`}>
        {value(shop ? shopName(shop, lang) : '')}
      </span>
      <span className={`${styles.value} ${styles.colCategory}`}>
        {value(shop ? shopCategoryLabel(shop, lang) : '')}
      </span>
      <span className={`${styles.value} ${styles.colLocation}`}>
        {value(shop ? shopAddress(shop, lang) : '')}
      </span>
      <span
        className={`${styles.value} ${styles.colStatus} ${
          isOpen === true ? styles.statusOpen : isOpen === false ? styles.statusClosed : ''
        }`}
      >
        {isOpen === null ? '-' : pick(isOpen ? OPEN : CLOSED, lang)}
      </span>
    </NoticeBoard>
  );
}
