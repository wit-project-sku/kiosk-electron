/**
 * Composition root — extended with AI photo pipeline services.
 */

import { database, type Database } from './database/Database';
import { ImageRepository } from './database/repositories/ImageRepository';
import { AnalyticsRepository } from './database/repositories/AnalyticsRepository';
import { SessionRepository } from './database/repositories/SessionRepository';
import { TemplateRepository } from './database/repositories/TemplateRepository';
import { SyncQueueRepository } from './database/repositories/SyncQueueRepository';
import { LocalCacheRepository } from './database/repositories/LocalCacheRepository';
import { FailedRequestRepository } from './database/repositories/FailedRequestRepository';
import { PhotoSessionRepository } from './database/repositories/PhotoSessionRepository';
import { FootfallRepository } from './database/repositories/FootfallRepository';
import { HeightRepository } from './database/repositories/HeightRepository';
import { TranslationRepository } from './database/repositories/TranslationRepository';
import { PhotoArchiveRepository } from './database/repositories/PhotoArchiveRepository';
import { ImageService } from './services/ImageService';
import { SettingsService } from './services/SettingsService';
import { DisplayService } from './services/DisplayService';
import { AnalyticsService } from './services/AnalyticsService';
import { SessionService } from './services/SessionService';
import { TemplateService } from './services/TemplateService';
import { KioskService } from './services/KioskService';
import { LocalCacheService } from './services/LocalCacheService';
import { ShopService } from './services/ShopService';
import { ButtonLayoutService } from './services/ButtonLayoutService';
import { BannerService } from './services/BannerService';
import { BackgroundService } from './services/BackgroundService';
import { RemoteImageCache } from './services/RemoteImageCache';
import { AttractionService } from './services/AttractionService';
import { SpotDiffService } from './services/SpotDiffService';
import { OutfitService } from './services/OutfitService';
import { JejuCourseService } from './services/JejuCourseService';
import { InsaCourseService } from './services/InsaCourseService';
import { StatsService } from './services/StatsService';
import { FailedRequestService } from './services/FailedRequestService';
import { TranslationService } from './services/TranslationService';
import { WeatherService } from './services/WeatherService';
import { FlightService } from './services/FlightService';
import { SailingService } from './services/SailingService';
import { ExchangeService } from './services/ExchangeService';
import { SubtitleService } from './services/SubtitleService';
import { EventsService } from './services/EventsService';
import { TrafficService } from './services/TrafficService';
import { LotteService } from './services/LotteService';
import { DonationService } from './services/DonationService';
import { DonationPaymentClient } from './services/DonationPaymentClient';
import { SyncService } from './services/sync/SyncService';
import { CameraService } from './services/camera/CameraService';
import { CaptureService } from './services/camera/CaptureService';
import { AIService } from './services/ai/AIService';
import { GoogleDriveService } from './services/drive/GoogleDriveService';
import { PhotoGenerationService } from './services/photo/PhotoGenerationService';
import { ImageHostService } from './services/photo/ImageHostService';
import { PhotoWorkflowService } from './services/photo/PhotoWorkflowService';
import { AutoShotService } from './services/photo/AutoShotService';
import { PhotoArchiveService } from './services/photoArchive/PhotoArchiveService';
import type { ShotLedger } from './services/shotLedger/ShotLedger';
import { SqliteShotLedger } from './services/shotLedger/SqliteShotLedger';
import { MotionGameService } from './services/motion/MotionGameService';
import { TryOnService } from './services/tryon/TryOnService';
import { readTryOnKey } from './services/tryon/tryOnApi';
import { FootfallService } from './services/footfall/FootfallService';
import { FootfallUploader, resolveUploadSchedule } from './services/footfall/FootfallUploader';
import { isBetaChannel } from './core/appIdentity';
import { HeightService } from './services/height/HeightService';
import { ScreenStateMonitor } from './core/ScreenStateMonitor';
import { SelfTestService } from './services/selfTest/SelfTestService';
import { ZedSidecarManager } from './core/ZedSidecarManager';
import { appPaths } from './core/paths';
import { createLogger } from './core/logger';
import { UpdateService } from './updater/UpdateService';
import { UpdateCommandService } from './updater/UpdateCommandService';
import { HealthReporter } from './core/HealthReporter';

const log = createLogger('container');

export interface AppContainer {
  database: Database;
  images: ImageService;
  settings: SettingsService;
  display: DisplayService;
  analytics: AnalyticsService;
  sessions: SessionService;
  templates: TemplateService;
  sync: SyncService;
  kiosk: KioskService;
  cache: LocalCacheService;
  failedRequests: FailedRequestService;
  camera: CameraService;
  capture: CaptureService;
  ai: AIService;
  drive: GoogleDriveService;
  photoGeneration: PhotoGenerationService;
  photoWorkflow: PhotoWorkflowService;
  /** 사진 보관 — copies the photo folder (original + composite) to the server for Google Drive. */
  photoArchive: PhotoArchiveService;
  /** 제주 모션 게임 — which camera game Monitor 2 is running. */
  motionGame: MotionGameService;
  /** 제주 실시간 가상 피팅 (TryItOn), lab only. */
  tryOn: TryOnService;
  translations: TranslationService;
  weather: WeatherService;
  flights: FlightService;
  sailings: SailingService;
  exchange: ExchangeService;
  subtitles: SubtitleService;
  shops: ShopService;
  buttons: ButtonLayoutService;
  banners: BannerService;
  backgrounds: BackgroundService;
  /** 제주 관광명소 catalogue (여기는 제주도 > 관광명소). */
  attractions: AttractionService;
  spotDiff: SpotDiffService;
  outfits: OutfitService;
  /** 제주 AI 코스 추천 — live, uncached, 제주 kiosks only. */
  jejuCourse: JejuCourseService;
  /** 인사동 AI 코스 추천 — live, uncached. */
  insaCourse: InsaCourseService;
  stats: StatsService;
  events: EventsService;
  /** 화성휴게소 도로교통상황 — live, last good value kept. */
  traffic: TrafficService;
  lotte: LotteService;
  /** 기부 — admin-be donation API for the in-app donation screens. */
  donations: DonationService;
  /** 기부 card payments through the local payment agent. */
  donationPayments: DonationPaymentClient;
  updater: UpdateService;
  updateCommands: UpdateCommandService;
  health: HealthReporter;
  /** 유동인구 — anonymous passer-by counting (camera pipeline lives in the renderer). */
  footfall: FootfallService;
  /** 자동 촬영 — the daily minimum at venues that have one. */
  autoShot: AutoShotService;
  /** Nightly 21:30 push of the day's 유동인구 counts. */
  footfallUploader: FootfallUploader;
  /** 키 측정 — anonymous ZED height analytics, 제주 only. Inert everywhere else. */
  height: HeightService;
  /** "Running but broken" — windows, apps, foreground, frozen screen (5-minute poll headers). */
  screenState: ScreenStateMonitor;
  /** 자동 점검 — the one self-check after the app starts. */
  selfTest: SelfTestService;
}

let container: AppContainer | null = null;

export function createContainer(): AppContainer {
  if (container) return container;

  const imageRepo = new ImageRepository(database);
  const analyticsRepo = new AnalyticsRepository(database);
  const sessionRepo = new SessionRepository(database);
  const templateRepo = new TemplateRepository(database);
  const syncRepo = new SyncQueueRepository(database);
  const cacheRepo = new LocalCacheRepository(database);
  const failedRepo = new FailedRequestRepository(database);
  const photoSessionRepo = new PhotoSessionRepository(database);
  const translationRepo = new TranslationRepository(database);
  const footfallRepo = new FootfallRepository(database);
  const heightRepo = new HeightRepository(database);

  const kiosk = new KioskService();
  const analytics = new AnalyticsService(analyticsRepo, kiosk);
  const cache = new LocalCacheService(cacheRepo);
  const failedRequests = new FailedRequestService(failedRepo);
  const translations = new TranslationService(translationRepo);
  const shops = new ShopService(cache, kiosk);
  const buttons = new ButtonLayoutService(cache, kiosk);
  const banners = new BannerService(cache, kiosk);
  // One image mirror PER service, each in its own subdirectory. They used to
  // share one, and each prune() read the other's files as retired — the outfit
  // sync deleted the 배경 테마 tiles right after the picker was pointed at them.
  const backgrounds = new BackgroundService(cache, kiosk, new RemoteImageCache('backgrounds'));
  const attractions = new AttractionService(cache, kiosk);
  const spotDiff = new SpotDiffService(cache, kiosk);
  const outfits = new OutfitService(cache, kiosk, new RemoteImageCache('outfits'));
  // No cache dependency: every recommendation is a fresh POST. It only needs
  // the kiosk so it can stamp `kioskId` on the request itself.
  const jejuCourse = new JejuCourseService(kiosk);
  const insaCourse = new InsaCourseService(kiosk);
  // 촬영 장부 lives next to main.log (shot-ledger.db + shot-ledger.txt). If the
  // file cannot be opened the service keeps rows in memory and also puts every
  // unsent shot in the old failed-request queue, which is on disk.
  let shotLedger: ShotLedger | undefined;
  try {
    shotLedger = new SqliteShotLedger(appPaths.logs);
  } catch (error) {
    log.error('Shot ledger unavailable; shots fall back to the failed-request queue', error);
  }
  const stats = new StatsService(kiosk, failedRequests, { ledger: shotLedger });
  const weather = new WeatherService(cache, kiosk);
  const flights = new FlightService(cache, kiosk);
  const sailings = new SailingService(cache, kiosk);
  const exchange = new ExchangeService(cache);
  const subtitles = new SubtitleService(cache, kiosk);
  const events = new EventsService();
  const traffic = new TrafficService();
  const lotte = new LotteService(kiosk, new RemoteImageCache('floor-maps'));

  const display = new DisplayService();
  const camera = new CameraService();
  const capture = new CaptureService();
  // AIService defaults to the Digicon AR transport (process_image / process_and_combine).
  const ai = new AIService(failedRequests);
  const drive = new GoogleDriveService(failedRequests);
  const imageHost = new ImageHostService();
  const photoGeneration = new PhotoGenerationService(
    capture,
    ai,
    drive,
    photoSessionRepo,
    analytics,
    imageHost,
    stats,
    kiosk,
  );
  const photoWorkflow = new PhotoWorkflowService(display, camera);
  // 사진 보관. Reads the photo folder CaptureService writes to — it never hooks
  // the capture flow itself, so nothing above needs to know it exists.
  const photoArchive = new PhotoArchiveService({
    store: new PhotoArchiveRepository(database),
    // The machine's own id, not the preview site's: the W007 test rig must stay
    // 200 (excluded by the server) instead of archiving as the venue it previews.
    kioskNum: () => kiosk.identityNum(),
    photoDir: () => appPaths.generated,
  });

  // 유동인구. The service decides WHEN counting may run, and it decides it by
  // watching the photo workflow and the customer display — the two things that
  // open the camera. Subscribing here rather than editing those services keeps
  // the capture pipeline unaware that anything else wants the device.
  const footfall = new FootfallService(footfallRepo, kiosk, camera);
  const autoShot = new AutoShotService(kiosk, stats, photoGeneration, photoWorkflow);
  photoWorkflow.subscribe((state) => footfall.onPhotoWorkflowChanged(state));
  display.subscribe((state) => footfall.onDisplayStateChanged(state));
  // Beta builds upload hourly so test kiosks show their counts within the hour;
  // production stays nightly. FOOTFALL_UPLOAD_SCHEDULE overrides either way.
  const footfallUploader = new FootfallUploader(
    footfallRepo,
    kiosk,
    footfall,
    resolveUploadSchedule(process.env['FOOTFALL_UPLOAD_SCHEDULE'], isBetaChannel()),
  );

  // 제주 모션 게임. A running camera game means the customer display has the
  // camera open, so counting yields exactly as it does for a photo session.
  // It has its own 'motion-game' reason so the game ending cannot clear
  // the display's. Every other camera flow (auto-shot, self-test, FillMe)
  // claims the camera itself through lib/cameraLease → footfall:cameraClaim.
  const motionGame = new MotionGameService();
  motionGame.subscribe((state) => footfall.onMotionGameChanged(state));

  // 제주 실시간 가상 피팅 (lab only). No footfall blocker: both of its screens claim
  // the camera through lib/cameraLease.
  const tryOn = new TryOnService({
    key: () => readTryOnKey(appPaths.userData),
    mock: () => process.env['TRYITON_MOCK'] === '1',
    outfitImage: (code) => {
      const outfit = outfits.list().find((o) => o.code === code);
      return outfit?.sourceImageUrl ?? outfit?.imageUrl ?? null;
    },
    kioskId: () => kiosk.identityCode(),
  });

  // 키 측정. Subscribes to the same workflow broadcast 유동인구 does, for the same
  // reason: the capture pipeline stays unaware that anything else is watching,
  // and nothing it does can be delayed or failed by what happens here. Unlike
  // 유동인구 this needs no camera arbitration at all — the ZED is a second,
  // physically separate device that the photo path never opens.
  const height = new HeightService(new ZedSidecarManager(), heightRepo, kiosk);
  photoWorkflow.subscribe((state) => height.onPhotoWorkflowChanged(state));
  // `/shots/v2` reports each capture's measurement with its shot.
  stats.setMeasurementSource(() => height.claimShotMeasurement());

  // The remote "update now" trigger drives the SAME updater instance as the
  // weekly scheduler, so both paths share one state machine (no double download,
  // no competing installs). Hence the updater is built here rather than inline
  // in the container literal below.
  const updater = new UpdateService();
  const health = new HealthReporter(kiosk);
  const screenState = new ScreenStateMonitor();
  health.setScreenSource((consume) => screenState.snapshot(consume));
  const updateCommands = new UpdateCommandService(updater, kiosk, health);

  const sync = new SyncService(syncRepo, analyticsRepo, failedRequests, cache, photoGeneration);
  sync.setTransport(SyncService.createTransport(cache, failedRequests, kiosk, translations));
  // Let night sync retry any menu-touch POSTs that failed while offline.
  sync.setStatsService(stats);
  // 기부 saves the server missed after payment are kept and re-sent at night.
  const donations = new DonationService({
    failedRequests,
    pendingDir: () => appPaths.donationPending,
  });
  sync.setDonationService(donations);

  container = {
    database,
    sync,
    analytics,
    images: new ImageService(imageRepo, sync, analytics),
    settings: new SettingsService(),
    display,
    sessions: new SessionService(sessionRepo, analytics),
    templates: new TemplateService(templateRepo),
    kiosk,
    cache,
    failedRequests,
    camera,
    capture,
    ai,
    drive,
    photoGeneration,
    photoWorkflow,
    photoArchive,
    motionGame,
    tryOn,
    translations,
    weather,
    flights,
    sailings,
    exchange,
    subtitles,
    shops,
    buttons,
    banners,
    backgrounds,
    attractions,
    spotDiff,
    outfits,
    jejuCourse,
    insaCourse,
    stats,
    events,
    traffic,
    lotte,
    donations,
    donationPayments: new DonationPaymentClient(),
    updater,
    updateCommands,
    health,
    footfall,
    autoShot,
    footfallUploader,
    height,
    screenState,
    selfTest: new SelfTestService(kiosk, health, screenState, buttons, outfits, height),
  };

  return container;
}

export function getContainer(): AppContainer {
  if (!container) throw new Error('Container accessed before initialization.');
  return container;
}
