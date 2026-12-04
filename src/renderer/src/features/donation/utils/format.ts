export function formatCurrency(amount: number): string {
  return amount.toLocaleString('ko-KR');
}

/** Fills a `{y}` `{m}` `{d}` date template (the screen passes `t('Donation_Common_Date')`). */
export function formatDonationDate(isoDate: string, template = '{y}.{m}.{d}'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return template
    .replace('{y}', String(date.getFullYear()))
    .replace('{m}', String(date.getMonth() + 1))
    .replace('{d}', String(date.getDate()));
}

const KIOSK_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Header date label like "2025-09-13(Mon)". */
export function formatKioskDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}(${KIOSK_WEEKDAYS[date.getDay()]})`;
}
