/**
 * The 롯데 home entries' copy (title + 부제 per screen), shared by the home cards and the
 * 네비게이션 메뉴 (lotteMenu.ts), and the 화장실 button's routing, which both of them use.
 */
import type { Lang } from '@renderer/lib/i18n';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLotteNav } from './lotteNav';
import { useFloorGuideUi } from './lotteFloorGuideData';
import { lotteSite } from './lotteSample';

export type Copy = { ko: string; en: string; ja: string; zh: string };

export const COPY: Record<string, { title: Copy; sub: Copy }> = {
  ai_search: {
    title: { ko: "'롯데' 뭐하지", en: 'LOTTE To Do', ja: 'ロッテで何する', zh: '在乐天做什么' },
    sub: { ko: '영화 전후 코스', en: 'Before & after the movie', ja: '映画の前後コース', zh: '观影前后路线' },
  },
  market: {
    title: { ko: '위드마켓', en: 'With Market', ja: 'ウィズマーケット', zh: 'With Market' },
    sub: { ko: '굿즈 만들기', en: 'Make goods', ja: 'グッズ作り', zh: '制作周边' },
  },
  events: {
    title: { ko: '롯데 이벤트', en: 'LOTTE Events', ja: 'ロッテイベント', zh: '乐天活动' },
    sub: { ko: '롯데 행사', en: 'Events & offers', ja: '催事・特典', zh: '活动与优惠' },
  },
  eat: {
    title: { ko: "'롯데' 뭐먹지", en: 'LOTTE To Eat', ja: 'ロッテで何食べる', zh: '在乐天吃什么' },
    sub: { ko: '맛집 추천', en: 'Restaurants', ja: 'グルメ', zh: '美食推荐' },
  },
  shop: {
    title: { ko: "'롯데' 뭐사지", en: 'LOTTE To Buy', ja: 'ロッテで何買う', zh: '在乐天买什么' },
    sub: { ko: '쇼핑 추천', en: 'Shopping', ja: 'ショッピング', zh: '购物推荐' },
  },
  cinema: {
    title: { ko: '롯데시네마', en: 'LOTTE Cinema', ja: 'ロッテシネマ', zh: '乐天影城' },
    sub: { ko: '상영 시간표', en: 'Showtimes', ja: '上映時間', zh: '放映时间' },
  },
  about: {
    title: { ko: '여기는 롯데', en: 'This is LOTTE', ja: 'ここはロッテ', zh: '这里是乐天' },
    sub: { ko: '시설 소개', en: 'About this place', ja: '施設紹介', zh: '设施介绍' },
  },
  hello: {
    title: { ko: '안녕 롯데', en: 'Hello LOTTE', ja: 'こんにちはロッテ', zh: '你好乐天' },
    sub: { ko: '캐릭터 소개', en: 'Meet the character', ja: 'キャラクター紹介', zh: '角色介绍' },
  },
  movie_share: {
    title: { ko: '영화 나눔', en: 'Movie Sharing', ja: '映画シェア', zh: '电影分享' },
    sub: { ko: '5편 보면 1편 나눔', en: 'Watch 5, share 1', ja: '5本観たら1本シェア', zh: '看5部分享1部' },
  },
  stories: {
    title: { ko: '오늘의 사연', en: "Today's Stories", ja: '今日のストーリー', zh: '今日故事' },
    sub: { ko: '사연 보기', en: 'View stories', ja: 'ストーリーを見る', zh: '查看故事' },
  },
};

/** Localization_Lotte rows for each home entry: [title, subtitle]. COPY is the authored fallback. */
export const SHEET_KEYS: Record<string, readonly [string, string]> = {
  ai_search: ['MainButton_AI', 'MainButton_AI_Subtext'],
  market: ['MainButton_Goods', 'MainButton_Goods_Subtext'],
  events: ['MainButton_Event', 'MainButton_Event_Subtext'],
  eat: ['MainButton_ToEat', 'MainButton_ToEat_Subtext'],
  shop: ['MainButton_ToBuy', 'MainButton_ToBuy_SubText'],
  cinema: ['MainButton_Cinema', 'MainButton_Cinema_Subtext'],
  about: ['MainButton_Here', 'MainButton_Here_Subtext'],
  hello: ['MainButton_Greeting', 'MainButton_Greeting_Subtext'],
  movie_share: ['MainButton_FilmShare', 'MainButton_FilmShare_Subtext'],
  stories: ['MainButton_Story', 'MainButton_Story_Subtext'],
};

/**
 * 화장실: the 층별안내 on the kiosk's own building with 화장실 marked (LotteRestroomGuide), or
 * 롯데 시설안내 — its 화장실 chip first — where the site has no plans (site.restroomList).
 */
export function openLotteRestroom(controller: KioskController): void {
  if (lotteSite(controller.kioskId).restroomList) {
    useLotteNav.getState().enterList(null, '화장실');
    controller.navigate('help', '화장실');
    return;
  }
  useFloorGuideUi.getState().open(null, 'RESTROOM');
  controller.navigate('restroom', '화장실');
}

/**
 * The search field's line, standing in for the sheet's Main_Search row — the home bar and the 검색
 * page read the same row. The examples stay in Latin letters: the keyboard types Korean and Latin only.
 */
export const LOTTE_SEARCH_HINT: Copy & Partial<Record<Lang, string>> = {
  ko: '매장·시설 이름으로 찾기 (예: 나이키, 화장실)',
  en: 'Find a store or facility (e.g. Nike, restroom)',
  ja: '店舗・施設名で検索（例：Nike、restroom）',
  zh: '按店铺或设施名称搜索（例：Nike、restroom）',
  vi: 'Tìm cửa hàng, tiện ích (VD: Nike, restroom)',
  th: 'ค้นหาร้านค้าหรือสิ่งอำนวยความสะดวก (เช่น Nike, restroom)',
  ru: 'Поиск магазинов и удобств (напр. Nike, restroom)',
  id: 'Cari toko atau fasilitas (mis. Nike, restroom)',
};
