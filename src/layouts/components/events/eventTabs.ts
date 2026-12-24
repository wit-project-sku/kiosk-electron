import type { EventCategory } from '@shared/types/events';

/** Category tabs → API eventCategory, labels from the sheet. Every site's list has these four. */
export const CATEGORY_TABS: readonly { key: string; value: EventCategory }[] = [
  { key: 'Event_Category_All', value: 'ALL' },
  { key: 'Event_Category_performance', value: 'SHOW' },
  { key: 'Event_Category_exibition', value: 'EXHIBITION' },
  { key: 'Event_Category_etc', value: 'ETC' },
];

/** One grid row: poster, title, venue and the row gap. What ▲ ▼ scroll by. */
export const EVENT_ROW_PITCH = 864;
