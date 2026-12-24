/**
 * Server numbers of the kiosks with 오늘의 사연: 롯데 (W012~W014) and 혜화 (W015). The server keeps a
 * list of its own and answers 400 "사연을 올릴 수 없는 키오스크입니다" for the rest. On 2026-12-18 stage
 * still said so for 15: until it is let in there, 혜화 shows 사연 없음.
 */
export const STORY_KIOSK_NUMS: ReadonlySet<number> = new Set([12, 13, 14, 15]);
