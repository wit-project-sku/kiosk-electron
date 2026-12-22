/**
 * Copy for 실시간 가상 피팅. Lab only, so it lives here and not in the Localization
 * sheet; the four other languages read English.
 *
 * ★ The `notice*` lines are a working draft for lab tests, not reviewed legal text.
 */
import type { Lang } from '@renderer/lib/i18n';
import type { TryOnError } from '@shared/types/tryon';

const TEXT = {
  homeButton: { ko: '실시간 가상 피팅', en: 'Live Try-On', ja: 'ライブ試着', zh: '实时试穿' },
  title: { ko: '실시간 가상 피팅', en: 'Live Virtual Try-On', ja: 'ライブバーチャル試着', zh: '实时虚拟试穿' },
  subtitle: {
    ko: '옷을 고르면 큰 화면에서 바로 입어 볼 수 있어요',
    en: 'Pick an outfit and wear it live on the big screen',
    ja: '服を選ぶと、大画面ですぐに試着できます',
    zh: '选择服装，即可在大屏幕上实时试穿',
  },

  noticeTitle: {
    ko: '카메라 사용 안내',
    en: 'Before we turn on the camera',
    ja: 'カメラ使用のご案内',
    zh: '摄像头使用说明',
  },
  notice1: {
    ko: '카메라 영상과 사진이 외부 AI 서비스(TryItOn)로 전송되어, 옷을 입은 모습으로 바뀝니다.',
    en: 'Your camera video and photo are sent to an outside AI service (TryItOn), which changes your outfit.',
    ja: 'カメラの映像と写真は外部のAIサービス(TryItOn)に送信され、服を着た姿に変換されます。',
    zh: '摄像头视频和照片会发送至外部AI服务（TryItOn），并替换您的服装。',
  },
  notice2: {
    ko: '영상과 사진은 해외 서버에서 처리될 수 있습니다.',
    en: 'They may be processed on servers outside Korea.',
    ja: '映像と写真は海外のサーバーで処理される場合があります。',
    zh: '视频和照片可能在韩国境外的服务器上处理。',
  },
  notice3: {
    ko: '이 키오스크에는 영상과 사진을 저장하지 않습니다.',
    en: 'This kiosk does not save your video or photo.',
    ja: 'このキオスクには映像も写真も保存しません。',
    zh: '本自助终端不会保存您的视频或照片。',
  },
  notice4: {
    ko: '만 14세 미만 어린이는 보호자의 동의를 받아 이용해 주세요.',
    en: 'Children under 14 need a parent or guardian to agree.',
    ja: '14歳未満のお子様は、保護者の同意を得てご利用ください。',
    zh: '14岁以下儿童须经监护人同意后使用。',
  },
  agree: { ko: '동의하고 시작하기', en: 'Agree and start', ja: '同意して始める', zh: '同意并开始' },
  decline: { ko: '동의하지 않아요', en: 'No, go back', ja: '同意しない', zh: '不同意' },

  pickTitle: { ko: '입어 볼 옷을 골라 주세요', en: 'Pick an outfit', ja: '試着する服を選んでください', zh: '请选择要试穿的服装' },
  start: { ko: '큰 화면에서 입어 보기', en: 'Try it on', ja: '大画面で試着する', zh: '在大屏幕上试穿' },
  noOutfits: {
    ko: '의상을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.',
    en: 'The outfits could not be loaded. Please check the internet connection.',
    ja: '衣装を読み込めませんでした。インターネット接続をご確認ください。',
    zh: '无法加载服装，请检查网络连接。',
  },

  lookUp: { ko: '큰 화면을 봐 주세요', en: 'Look at the big screen', ja: '大画面をご覧ください', zh: '请看大屏幕' },
  connecting: { ko: '옷을 준비하고 있어요', en: 'Getting your outfit ready', ja: '衣装を準備しています', zh: '正在准备服装' },
  connectingSub: {
    ko: '전신이 보이도록 뒤로 물러서 주세요',
    en: 'Step back so your whole body is in view',
    ja: '全身が映るように後ろへ下がってください',
    zh: '请后退，让全身出现在画面中',
  },
  live: { ko: '지금 입어 보는 중', en: 'You are live', ja: '試着中', zh: '正在试穿' },
  secondsLeft: { ko: '남은 시간(초)', en: 'Seconds left', ja: '残り時間（秒）', zh: '剩余时间（秒）' },
  switchHint: { ko: '다른 옷을 누르면 바로 바뀌어요', en: 'Tap another outfit to change', ja: '別の服を押すとすぐに変わります', zh: '点击其他服装即可更换' },
  endedTime: { ko: '체험 시간이 끝났어요', en: 'Your live time is over', ja: '体験時間が終わりました', zh: '体验时间已结束' },
  endedLeft: {
    ko: '화면에 사람이 보이지 않아 멈췄어요',
    en: 'Stopped because nobody was in view',
    ja: '人が映らなくなったため停止しました',
    zh: '画面中没有人，已停止',
  },
  countdown: { ko: '사진을 찍을게요', en: 'Taking your picture', ja: '写真を撮ります', zh: '准备拍照' },
  countdownSub: { ko: '큰 화면을 보고 잠시 멈춰 주세요', en: 'Look at the big screen and hold still', ja: '大画面を見て、そのままお待ちください', zh: '请看大屏幕并保持不动' },
  generating: { ko: 'AI가 사진을 만들고 있어요', en: 'AI is making your picture', ja: 'AIが写真を作成しています', zh: 'AI正在生成照片' },
  generatingSub: { ko: '잠시만 기다려 주세요', en: 'One moment, please', ja: '少々お待ちください', zh: '请稍候' },
  result: { ko: '사진이 완성됐어요', en: 'Your picture is ready', ja: '写真が完成しました', zh: '照片已完成' },

  takePhoto: { ko: '사진 찍기', en: 'Take picture', ja: '写真を撮る', zh: '拍照' },
  retake: { ko: '사진 다시 찍기', en: 'Retake picture', ja: '写真を撮り直す', zh: '重新拍照' },
  photoOnly: { ko: '사진만 찍기', en: 'Just take a picture', ja: '写真だけ撮る', zh: '只拍照' },
  again: { ko: '다시 입어 보기', en: 'Try on again', ja: 'もう一度試着する', zh: '再次试穿' },
  otherOutfit: { ko: '다른 옷 고르기', en: 'Pick another outfit', ja: '別の服を選ぶ', zh: '选择其他服装' },
  stop: { ko: '그만하기', en: 'Stop', ja: 'やめる', zh: '停止' },

  aiVideo: { ko: 'AI로 변환된 영상입니다', en: 'AI-modified video', ja: 'AIで加工された映像です', zh: 'AI处理的视频' },
  aiPhoto: { ko: 'AI로 만든 사진입니다', en: 'AI-generated picture', ja: 'AIで生成された写真です', zh: 'AI生成的照片' },
  mock: {
    ko: '테스트 모드: AI 없이 카메라 영상만 보여 줍니다',
    en: 'Test mode: camera only, no AI',
    ja: 'テストモード：AIなし、カメラ映像のみ',
    zh: '测试模式：仅显示摄像头画面，无AI',
  },
} as const satisfies Record<string, Partial<Record<Lang, string>> & { en: string }>;

const ERRORS: Record<TryOnError, { ko: string; en: string; ja: string; zh: string }> = {
  no_key: {
    ko: '이 기기에 TryItOn 키가 없어요. 직원에게 알려 주세요.',
    en: 'This kiosk has no TryItOn key. Please tell staff.',
    ja: 'この機器にTryItOnキーがありません。スタッフにお知らせください。',
    zh: '本机未设置TryItOn密钥，请告知工作人员。',
  },
  no_credits: {
    ko: 'AI 이용 횟수를 모두 썼어요. 직원에게 알려 주세요.',
    en: 'The AI credits have run out. Please tell staff.',
    ja: 'AIの利用枠がなくなりました。スタッフにお知らせください。',
    zh: 'AI额度已用完，请告知工作人员。',
  },
  busy: {
    ko: '지금 이용이 많아요. 잠시 후 다시 시도해 주세요.',
    en: 'The service is busy. Please try again shortly.',
    ja: 'ただいま混み合っています。しばらくしてからお試しください。',
    zh: '当前使用人数较多，请稍后再试。',
  },
  camera: {
    ko: '카메라를 열 수 없어요. 직원에게 알려 주세요.',
    en: 'The camera could not be opened. Please tell staff.',
    ja: 'カメラを開けません。スタッフにお知らせください。',
    zh: '无法打开摄像头，请告知工作人员。',
  },
  bad_image: {
    ko: '사진에서 모습을 찾지 못했어요. 전신이 보이게 다시 찍어 주세요.',
    en: 'We could not find you in the picture. Please retake it with your whole body in view.',
    ja: '写真に姿が見つかりませんでした。全身が映るように撮り直してください。',
    zh: '照片中未识别到人物，请露出全身后重新拍照。',
  },
  offline: {
    ko: '인터넷에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.',
    en: 'No internet connection. Please try again shortly.',
    ja: 'インターネットに接続できません。しばらくしてからお試しください。',
    zh: '无法连接网络，请稍后再试。',
  },
  failed: {
    ko: '연결하지 못했어요. 다시 시도해 주세요.',
    en: 'That did not work. Please try again.',
    ja: 'うまくいきませんでした。もう一度お試しください。',
    zh: '操作失败，请重试。',
  },
};

export type TryOnTextKey = keyof typeof TEXT;

const say = (map: Partial<Record<Lang, string>> & { en: string }, lang: Lang): string => map[lang] ?? map.en;

export const tryOnText = (key: TryOnTextKey, lang: Lang): string => say(TEXT[key], lang);
export const tryOnErrorText = (error: TryOnError, lang: Lang): string => say(ERRORS[error], lang);
