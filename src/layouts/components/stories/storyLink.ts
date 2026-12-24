import { STORY_KIOSK_NUMS } from '@shared/config/stories';
import { kioskNumOf } from '@shared/config/testRig';
import type { KioskId } from '@shared/types/kiosk';

/** 사연 보내기 — this site's WITS web page, by its server number; null on a site without stories. */
export function storySubmitLink(kioskId: KioskId): string | null {
  const n = kioskNumOf(kioskId);
  return STORY_KIOSK_NUMS.has(n) ? `https://www.witsapp.net/with/kiosks/${n}/today-story` : null;
}
