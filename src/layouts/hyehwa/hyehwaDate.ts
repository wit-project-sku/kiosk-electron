const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const p2 = (n: number): string => String(n).padStart(2, '0');

/** `2026-12-16(Wed)` — sub-page headers. */
export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}(${WEEKDAYS[d.getDay()]})`;
}

/** `2026-12-16(Wed)  ㅣ  06:00`, as 인사동's home header writes it. */
export function formatDateTime(d: Date): string {
  return `${formatDate(d)}  ㅣ  ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
