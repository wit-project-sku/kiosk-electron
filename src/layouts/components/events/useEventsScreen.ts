import { useRef, useState, type RefObject } from 'react';
import type { EventCategory, EventItem, EventRegion } from '@shared/types/events';
import { useEvents } from '@renderer/hooks/useEvents';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';

const PAGE_SIZE = 30;

/** The second tab's id and label. It has no region: it opens the quiz. */
const MBTI_TAB = 'MBTI';

interface EventsScreen {
  /** The site's own events, then MBTI. */
  tabs: readonly { id: string; label: string; selected: boolean; select: () => void }[];
  isMbti: boolean;
  category: EventCategory;
  selectCategory: (value: EventCategory) => void;
  items: EventItem[];
  loading: boolean;
  error: boolean;
  listRef: RefObject<HTMLDivElement | null>;
  scrollBy: (dy: number) => void;
  /** The event whose 상세 is open in the list's place. */
  detailId: number | null;
  openDetail: (eventId: number) => void;
  /** 뒤로: the open 상세 first, then the home. */
  goBack: () => void;
}

/** State of an 이벤트 page with a site tab and an MBTI tab (인사동, 오색시장, 화성휴게소, 제주). */
export function useEventsScreen(
  region: EventRegion,
  tabKey: string,
  goHome: () => void,
): EventsScreen {
  const lang = useLang();
  const [tab, setTab] = useState<string>(region);
  const [category, setCategory] = useState<EventCategory>('ALL');
  const [detailId, setDetailId] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const isMbti = tab === MBTI_TAB;
  const { items, loading, error } = useEvents(isMbti ? null : region, category, 1, PAGE_SIZE);

  const tabs = [
    { id: region as string, label: t(tabKey, lang) },
    { id: MBTI_TAB, label: MBTI_TAB },
  ].map(({ id, label }) => ({
    id,
    label,
    selected: id === tab,
    select: () => {
      setTab(id);
      setDetailId(null);
    },
  }));

  return {
    tabs,
    isMbti,
    category,
    selectCategory: (value) => {
      setCategory(value);
      listRef.current?.scrollTo({ top: 0 });
      setDetailId(null);
    },
    items,
    loading,
    error: Boolean(error),
    listRef,
    scrollBy: (dy) => listRef.current?.scrollBy({ top: dy, behavior: 'smooth' }),
    detailId,
    openDetail: setDetailId,
    goBack: () => (detailId === null ? goHome() : setDetailId(null)),
  };
}
