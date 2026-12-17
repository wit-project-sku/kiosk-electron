import { screenSubtitle, type Lang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';

/**
 * The description under a page's title: its own sheet row, else the lists' shared one. Without the
 * sheet's bullet, as HyehwaPageFrame draws its own ★.
 */
export function pageSubtitle(title: string, lang: Lang): string {
  const text = screenSubtitle(title, lang) ?? t('SubHeader_ToEat', lang);
  return text.replace(/^\s*[*★]\s*/, '');
}
