import type { KioskController } from '@renderer/hooks/useKioskController';
import { trackEvent } from '@renderer/lib/analytics';
import { useSearchStore } from '@renderer/store/searchStore';
import { useSearchTyping, type SearchTyping } from './useSearchTyping';

/** The home's search field: Enter opens 검색 on what was typed, and does nothing on an empty field. */
export function useHomeSearch({
  navigate,
  kioskId,
}: Pick<KioskController, 'navigate' | 'kioskId'>): SearchTyping {
  const setStoreQuery = useSearchStore((s) => s.setQuery);
  return useSearchTyping('', (query) => {
    if (!query) return;
    trackEvent({ name: 'button_clicked', payload: { screen: 'search_submit', query, kioskId } });
    setStoreQuery(query);
    navigate('search', '검색');
  });
}
