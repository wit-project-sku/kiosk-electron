/**
 * Donation route → the screen id Monitor 2 picks its clip by.
 *
 * VideoSubtitle_귀이 has exactly three 기부 clips — Donation, Donation_Category,
 * Donation_Detail. The campaign LIST and DETAIL are what the last two describe;
 * the 학교 branch is the same journey with another beneficiary, so its list and
 * detail pages ride the same clips. Every other page stays on the entry clip.
 */
export type DonationScreenId = 'donation' | 'donation_category' | 'donation_detail';

const LIST_ROUTES = new Set(['/campaigns', '/school', '/school-wall']);
const DETAIL_ROUTES = new Set(['/campaign', '/school-detail', '/school-wall-detail']);

export function donationScreenFor(pathname: string): DonationScreenId {
  // Drop a query and any trailing slash so `/campaign?id=3` and `/campaign/`
  // both match the bare route.
  const path = (pathname.split('?')[0] ?? '').replace(/\/+$/, '') || '/';
  if (DETAIL_ROUTES.has(path)) return 'donation_detail';
  if (LIST_ROUTES.has(path)) return 'donation_category';
  return 'donation';
}
