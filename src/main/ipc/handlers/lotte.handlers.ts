import { IpcChannels } from '@shared/ipc/channels';
import type { AppContainer } from '@main/container';
import { handle } from '../registry';

/** 롯데 (W012~W014) 상영 시간표 · 오늘의 사연 · 영화 나눔 · 층별안내 · 건물 핫스팟 · 이벤트 · 뭐하지 코스 — see LotteService. */
export function registerLotteHandlers(container: AppContainer): void {
  handle(IpcChannels.LotteShowtimesGet, () => container.lotte.getShowtimes());
  handle(IpcChannels.LotteStoriesGet, () => container.lotte.getStories());
  handle(IpcChannels.LotteMovieShareSummaryGet, () => container.lotte.getMovieShareSummary());
  handle(IpcChannels.LotteFloorGuideGet, () => container.lotte.getFloorGuide());
  handle(IpcChannels.LotteBuildingsGet, () => container.lotte.getBuildings());
  handle(IpcChannels.LotteEventsGet, ({ category }) => container.lotte.getEvents(category));
  handle(IpcChannels.LotteEventDetailGet, ({ eventId }) => container.lotte.getEventDetail(eventId));
  handle(IpcChannels.LotteCourseRecommend, (request) => container.lotte.recommendCourse(request));
  handle(IpcChannels.LotteCourseInterestsGet, () => container.lotte.getCourseInterests());
}
