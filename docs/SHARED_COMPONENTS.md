# 공통 컴포넌트 목록

여러 지점이 함께 쓰는 화면 부품과 함수 목록이다. **새 화면을 만들거나 비슷한 코드를 복사하기 전에 먼저 확인한다.**

- 위치: `src/layouts/components` (FillMe는 `src/layouts/fillme`, 촬영은 `src/layouts/photo`)
- import: `@layouts/components/...`
- ⚠️ 여기 있는 파일을 고치면 **표에 적힌 모든 지점이 함께 바뀐다.** 고친 뒤에는 해당 지점 화면을 모두 확인한다.
- 폴더 구조는 [ARCHITECTURE.md](ARCHITECTURE.md), 공통화 기준은 [CODE_CONVENTION.md](CODE_CONVENTION.md)를 본다.

## 1. 한눈에 보기

● 사용 · ○ 일부만 사용 · – 사용 안 함

| 컴포넌트 | 하는 일 | 인사동 | 오색 | 화성 | 제주 | 롯데 | 혜화 |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `SideRail` | 왼쪽 버튼 (홈 · 뒤로 · ♿) | ● | ● | ● | – | – | ● |
| `ModeBar` | ♿ 모드 안내줄 | ● | ● | ● | ● | ● | ● |
| `FlowHeader` | 하위 화면 헤더 (설명이 길면 본문을 내림) | ● | ● | ● | – | – | – |
| `FixedHeader` | 하위 화면 헤더 (본문은 그대로) | – | – | – | ● | ● | ● |
| `BannerSlot` | 광고 배너의 자리 (하단, ♿에서는 안내줄 바로 아래) | ● | ● | ● | ● | ● | ● |
| `NoticePanel` | 홈 상단 배너 (공지 · 날씨) | ● | ● | ● | ● | ● | ● |
| `NoticeBoard` | 상단 배너 안의 표 바탕과 더보기 | – | ● | ● | ● | ● | ● |
| `ShopBoard` | 오늘의 상점 표 | – | ● | – | – | – | ● |
| `useShopList` | 뭐먹지 · 뭐사지의 동작 (분류 탭 · 초성 · 정렬) | ● | ● | ● | ● | ● | ● |
| `ShopList` | 뭐먹지 · 뭐사지 · 숙박 · 미술관 · 도와줘 목록 | ● | ● | ○ | – | – | ● |
| `PlaceList` | 목록 화면의 모양 (탭 · 초성 · 카드 · ▲▼) | ● | ● | ● | – | – | ● |
| `PlaceCard` | 목록과 검색의 한 줄 카드 | ● | ● | ● | – | – | ● |
| `SpotDetailCard` | 장소 상세 카드 | ● | ● | – | – | – | ● |
| `AttractionGrid` | 관광명소 지도와 카드 | ● | ● | – | – | – | ● |
| `CourseBuilder` · `CourseResult` | 뭐하지 (AI 코스 추천) | ● | ● | – | – | – | ● |
| `WebScreen` | 외부 사이트를 띄우는 화면 (위드마켓 · 탐나오 · 제주큐랑) | – | – | – | ● | ● | – |
| `ShopSearch` | 검색 화면 (사진 4장 카드) | – | – | – | ● | ● | – |
| `ListSearch` | 검색 화면 (한 줄 카드) | ● | ● | ● | – | – | ● |
| `HomeSearchRow` | 홈의 검색줄 (홈 버튼 · 검색창 · 언어 버튼) | ● | ● | ● | ● | ● | ● |
| `HomeCard` | 홈 카드 3개 (뭐하지 · 마켓 · 이벤트) | ○ | ● | ● | ● | ○ | ○ |
| `LanguagePicker` | 언어 선택 | ● | ● | ● | ● | ● | ● |
| `ExchangePanel` | 환율 | ● | ● | ● | ● | – | – |
| `TaxfreePanel` | TAX-FREE 카드와 탭 3개 | ● | ● | ● | – | – | ● |
| `EventsPage` | 이벤트 | ● | ● | ● | ○ | – | ● |
| `TransportPanel` | 교통안내 (대중교통 · 지도 · 주차장) | ● | – | – | – | – | ● |
| `StoriesPage` | 오늘의 사연 | – | – | – | – | ● | ● |
| `HelloTopics` | 안녕 '…'의 취미생활 · 건강습관 카드 | ● | ● | ● | ● | – | – |
| `HelloPanel` | 안녕 '…'의 본문 전체 (탭 · 소개 · 해시태그 줄) | – | ● | ● | – | – | – |
| `keyboard/` | 화면 키보드와 한글 입력 | ● | ● | ● | ● | ● | ● |
| `voice/` | 음성 안내 | – | – | – | ● | ● | – |
| `fillme/` | AI 손톱 건강 분석 | – | – | – | ● | ● | ● |
| `photo/` | AR 한복 촬영 | ● | ● | ● | ● | ● | – |

- `ShopList`의 화성 ○: 뭐먹지 · 뭐사지는 쓰고, 도와줘는 쓰지 않는다. 이유는 [8번](#8-일부러-합치지-않은-것)에 있다.

KADA는 화면 틀(`KioskScreenImage`)과 `photo/`만 쓴다.

## 2. 화면 부품

### `SideRail` — 왼쪽 버튼
홈 · 뒤로 · ♿ 버튼 3개. ♿를 누르면 저상 모드가 켜지고 꺼진다.

```tsx
<SideRail icons={{ home, back }} onHome={goHome} onBack={goBack} />
```

- 인사동 · 오색 · 화성 화면에서는 아이콘이 이미 들어 있는 `InsadongLeftNav` · `OsanLeftNav` · `HwaseongLeftNav`를 쓴다.
- 제주 · 롯데는 그림 한 장 위에 터치 영역을 얹고 음성 버튼까지 있는 다른 구조라 따로 둔다.

### `ModeBar` — ♿ 모드 안내줄
"지금은 베리어프리 모드입니다." 줄. 문구와 높이는 `barrierFree.ts`에 있다.

```tsx
{lowReach && <ModeBar title={barrierFreeTitle(lang)} />}
```

- 제주 · 롯데 시안은 '배리어프리'로 적는다: `barrierFreeTitle(lang, BARRIER_FREE_KO_JEJU_LOTTE)`
- 높이를 계산에 쓸 때는 숫자를 적지 말고 `MODE_BAR_HEIGHT`를 쓴다.

### `FlowHeader` · `FixedHeader` — 하위 화면 헤더
화면에서는 직접 쓰지 않고 `InsadongHeader` · `OsanHeader` · `HwaseongHeader` · `JejuHeader` · `LotteHeader`를 쓴다. 혜화는 `HyehwaPageFrame`이 그려 준다.

- 위치와 글자 크기는 같고, **설명이 두 줄이 될 때의 동작**이 다르다.
  - `FlowHeader`(인사동 · 오색 · 화성): 아래로 늘어나고, 늘어난 만큼을 `--header-push`로 알려 본문을 내린다. 긴 제목은 글자를 줄인다.
  - `FixedHeader`(제주 · 롯데 · 혜화): 정해진 자리 안에서 위아래로 펼쳐지고 본문은 움직이지 않는다.
- 본문 CSS가 이 동작에 맞춰져 있어 둘을 하나로 합치지 않는다. 제주 · 롯데 · 혜화의 본문은 `--header-push`를 쓰지 않는다.
- KADA는 디자인이 달라 `KadaHeader`를 따로 쓴다.
- **지점 이름과 날짜 줄은 모든 지점에서 홈과 같은 자리(왼쪽 84, 위 125, 너비 2000)에 둔다.** 화면을 옮겨도 움직이지 않아야 한다. 헤더를 새로 만들 때도 지킨다.

### `BannerSlot` — 광고 배너의 자리
모든 화면의 광고 배너는 이것으로 그린다. ♿ 여부를 스스로 읽어 자리를 정하므로 **화면 CSS에 배너의 `top`을 적지 않는다.**

| 모드 | 자리 |
|---|---|
| 일반 | 맨 아래 (y 3267, 2160×573) |
| ♿ | 안내줄 바로 아래 (y 146, 2160×573) |

```tsx
<BannerSlot src={banner} onClick={open} label="상점 검색" />
```

- `onClick`이 없으면 눌리지 않는 그림이다. `src`가 없으면 아무것도 그리지 않는다.
- ♿에서는 화면이 헤더와 본문을 안내줄 + 573(= 719)만큼 내려 자리를 비운다. 일반 모드의 본문이 **y 3121 안에서 끝나거나 스크롤되어야** 들어간다.
  - 제주 · 롯데 · 혜화: `PageFrame`이 내려 준다.
  - 오색 · 화성: 화면을 `useBannerDrop()`(`bannerDrop.ts`)으로 감싼다. 안내줄만큼은 Kiosk가 이미 내렸다.
  - 인사동: `barrierFree.module.css`의 `shiftBanner`를 쓴다.
- 자리가 모자라 예외로 둔 화면
  - 오색 · 화성의 사진 촬영 화면: `atFoot` (♿에서도 맨 아래 — 시안대로)
  - 롯데 영화 시간 선택 · 손톱 분석 결과: `lowReachTight` (배너가 안내줄에 가려진 만큼 잘린다)
- TAX-FREE · 실시간 환율처럼 ♿에서 배너를 빼는 화면은 그리지 않으면 된다.
- 기부 화면은 ♿ 배치가 없어 자기 `FooterBanner`를 쓴다.
- 고친 뒤에는 `tests/e2e/banner.spec.ts`로 여섯 지점을 확인한다.

### `NoticePanel` · `NoticeBoard` — 홈 상단 배너 (`components/notice`)
`NoticePanel`은 공지와 날씨 카드, `NoticeBoard`는 그 안의 표 바탕과 '더보기'를 그린다. 표 내용은 지점마다 다르므로 지점에서 넣는다. 강조색은 테마의 `--kiosk-primary`를 따른다. '더보기' 앞 삼각형도 모든 지점이 같은 그림을 쓰고 색만 바뀐다.

```tsx
<NoticePanel text={notice} wide={lang !== 'ko'} low={lowReach} weather={{ label, onClick }} />
<NoticeBoard label={title} onOpen={open} moreText={more} low={lowReach}>{/* 표 내용 */}</NoticeBoard>
```

- 날씨 카드와 표 바탕은 모든 지점이 **불투명한 흰색(`#fff`)**이다 (2026-12-18). 예전의 반투명 흰색과 흐림 효과는 쓰지 않는다.
- 시안이 다른 값은 지점 CSS에서 `--notice-*` · `--board-*` · `--more-*` 변수로만 바꾼다. `top`이나 `height`를 직접 덮어쓰면 스타일을 불러오는 순서에 따라 결과가 달라진다.
- 인사동은 표가 없어 높이가 429다. 나머지 지점은 750이고 롯데월드몰만 787이다.
- 공지의 `<b>` 처리는 `parseNotice`가 한다.
- **그림과 제목이 있는 공지 (`feature`, 혜화 2026-12-21 · 인사동 · 오색 · 화성 · 제주 2026-12-23, 롯데만 제외):** 세로 막대 자리에 그림을, 문구 위에 제목을 둔다. 이때 문구는 `<b>` 없이 그대로 쓰고 줄바꿈을 살린다. 그림(230) · 글자(52) · 간격은 모든 지점이 같고 `NoticePanel.module.css`의 `.featured`가 정한다. 지점은 패널의 위치와 높이만 정한다.
- **지점에 넣는 법 (`mascotNotice`):** `insadongNotice.ts` · `hyehwaNotice.ts`처럼 제목과, 문구 · 그림 짝을 순서대로 적은 파일을 만들고 `<NoticePanel {...mascotNotice(지점_NOTICE, lang)} … />`로 넘긴다. 시트 키는 모든 지점이 `Notice_Mascot_Title`, `Notice_Mascot_Content` · `_2` · `_3` …이고, 행이 없으면 파일의 8개 언어 문구가 나온다. 예전 키 `NoticeContent`(제주는 월별 `-1` ~ `-12`)는 롯데 말고는 쓰지 않는다. 확인은 `tests/e2e/notice.spec.ts`.
- **여러 문구 돌리기 (`NoticeTicker`, 2026-12-22):** `feature`가 있을 때 `text`에 문구 배열을 주면 1분마다 다음 문구가 아래에서 올라온다. 마지막 다음에는 첫 문구로 돌아간다. 모든 문구는 가장 긴 문구의 높이를 쓰고 위쪽에 맞춰서, 제목과 본문 사이 간격이 문구마다 같다. 지금 보이는 문구에만 `data-testid="home-notice"`가 붙는다. Windows의 '애니메이션 효과'가 꺼져 있으면 `global.css`가 모든 전환을 0.01ms로 줄이는데, 이 롤링만 예외로 두어 그대로 움직인다 (2026-12-23).
  - **그림도 함께 (2026-12-23):** `feature.arts`에 문구 순서대로 그림을 하나씩 주면 문구와 같은 순간에 같이 올라온다. 한 장만 주면 그대로 멈춰 있다. 넘어가는 때는 `useRoll` 하나가 정한다.
- 공지 제목 · 본문은 모두 52px(제목은 굵게)이고 둘 사이는 24px이다. 그림의 위쪽은 제목의 위쪽에 맞춘다. 그림 파일은 여백을 잘라 넣는다 (내용이 한 변의 80~88%).

### `ShopList` · `AttractionGrid` · `SpotDetailCard` — 장소 목록과 상세 (`components/shops`)
본문만 그린다. 배경 · 헤더 · 왼쪽 버튼은 지점 화면이 그린다. 색은 테마의 `--kiosk-primary`를 따른다.

- 매장을 상세로 넘길 때는 `spotDetail.ts`의 `shopDetailItem`, 상세 화면에서 읽을 때는 `spotDetailData`를 쓴다.
- 사용 예: `InsadongListScreen` · `InsadongDetail`, `HyehwaListScreen` · `HyehwaDetail`
- `SpotDetailCard`는 내용만큼 길어지고, 넘치면 헤더와 하단 배너 사이에서 스크롤된다.
  - `map`은 이름 위의 지도, `directions`는 이동수단별 길 안내, `after`는 카드 아래에 이어지는 내용(다음 장소)이다.
  - 불러오지 못한 사진은 빈 이미지로 바뀐다.
  - 지점마다 다른 값은 `--detail-*` 변수로 준다. 예: `osan/osanShopDetail.ts`
  - 화성(휴게소 층별 지도) · 제주 · 롯데는 구성이 달라 따로 둔다.
- `ShopList`에 `category`를 주면 그 분류만 보여 주고 탭을 그리지 않는다. (예: 혜화 극장안내)
- `AttractionGrid`는 여기는 OO의 관광명소다. 지도에 보이는 곳만 카드로 남고, 핀을 누르면 그 카드로 이동한다.
  - 지점마다 다른 값(초성 줄, 카드 높이, 글꼴, ♿ 위치)은 `--sights-*` 변수로 준다. 예: `OsanAbout.module.css`의 `.root` · `.low`
  - 불러오지 못한 사진은 빈 이미지로 바뀐다.
  - 고친 뒤에는 `tests/e2e/attractions.spec.ts`(오색)와 `hyehwa.spec.ts`로 확인한다.
- 오른쪽 위아래 버튼은 `ScrollButtons`다. 목록이 아닌 화면도 이것을 쓴다.
  - 쓰는 곳: 위의 목록 화면들, 코스 결과, 검색(`ListSearch` · `ShopSearch`), 오색 역사, 제주(목록 · 도와줘 · 여기는 제주도 · 세계유산 · 거문오름 · 렌트카), 롯데(목록 · 이벤트), 인사동 · 오색 · 화성 이벤트
  - 자리는 2103 / 2223이다. 다르면 `vars`로 준다. 제주 · 롯데의 ♿ 자리는 `scrollPlaces.ts`에 있다: `SCROLL_LOW`는 2223 / 2343, `SCROLL_LOW_WIDE`는 2223 / 2428.
  - 색은 테마의 `--kiosk-primary`를 따르므로 지점별 화살표 그림을 넘기지 않는다.
  - 화면 위에 확대창이 뜨는 곳은 `--scroll-layer`로 버튼을 그 아래에 둔다. 예: `EventsPage`
  - `HwaseongWebScreen`은 웹 화면 안을 스크롤하므로 따로 둔다.
  - 고친 뒤에는 `tests/e2e/scrollButtons.spec.ts`로 확인한다.
- 데이터가 없어도 나와야 하는 탭은 `fixedTabs`로 준다. (예: 인사동 도와줘의 흡연장소) 지점별 설정은 `insadong/insadongLists.ts`, `hyehwa/hyehwaShops.ts`에 있다.
- 지점별 목록 설정은 `osan/osanLists.ts`, `hwaseong/hwaseongLists.ts`에도 있다.
- 목록은 세 층이다. 필요한 만큼만 쓴다.
  - `useShopList`: 매장 데이터에서 탭을 만들고 초성으로 거른다. 화면은 그리지 않는다. 카드 모양이 다른 제주 · 롯데는 이것만 쓴다. 다른 지점은 `ShopList`를 통해 쓴다.
  - `PlaceList`: 받은 카드를 그린다. 매장 목록이 아니거나 탭을 나누는 방식이 다른 화면(인사동 고궁안내, 화성 도와줘 · 전국시장 · 전국 휴게소)은 이것을 바로 쓴다.
  - `ShopList`: 위의 둘을 합친 것. 매장 목록은 보통 이것을 쓴다.
- 카드는 `PlaceCard`다. `ListSearch`도 같은 카드를 쓰므로, 고치면 목록과 검색이 함께 바뀐다.
  - `stacked`를 주면 사진이 글 아래로 가고 폭이 놓인 자리만큼 된다. (혜화 꿀Pick의 추천 10 Pick, 한 줄에 두 장)
- 지점마다 다른 크기는 `--list-*`, 카드는 `--card-*` 변수로 준다.
- 외국어에서는 이름을 자르지 않고, 주소와 설명은 두 줄까지 보여 준다. 카드가 그만큼 길어진다.
- ▲▼ 버튼은 목록이 화면보다 길 때만 나온다.

### `HomeCard` — 홈 카드
카드 구조는 `HomeCard.tsx`, 공통 크기 · 글자 · 배경색은 `homeCardBase.module.css`에 있다. 지점 CSS에서 `composes`로 가져온다.

```css
.cardAi {
  composes: first wide from '../components/homeCardBase.module.css';
}
```

| 순서 | 클래스 | 배경색 |
|---|---|---|
| 첫 번째 (뭐하지) | `first` | `#F5F1EF` |
| 두 번째 | `second` | `#F3EAE3` |
| 세 번째 (이벤트) | `third` | `#E7E6E6` |

- **크기는 모든 지점이 같다 (2026-12-18). 카드 높이는 310, 그림은 첫 번째 카드가 220, 두 번째와 세 번째 카드가 200이다 (2026-12-19). ♿에서도 같다.** 그림은 긴 변을 기준으로 한다. 지점 안의 둘째 줄(제주공항 · 여객터미널 · 롯데월드몰)도 높이가 같고, 그림이 오른쪽에 있는 카드는 200이다 (롯데월드몰 둘째 줄은 세 장 모두).
- **가로 길이는 세 장이 같다 (2026-12-21). 610 · 610 · 610이고, ♿에서는 줄이 짧아 595씩이다.** `even` 클래스로 정하고, ♿ 줄은 `--home-card-even: 595px`를 준다. 오른쪽에 있는 그림은 `calc(var(--home-card-even) - …)`로 카드 오른쪽 끝에서 잰다.
  - **카드 안 여백도 세 장이 같다 (2026-12-21).** 둘째 · 셋째 카드는 글자가 왼쪽, 그림이 오른쪽이고 글자의 왼쪽 여백과 그림의 오른쪽 여백이 모두 50이다 (`--home-card-pad`). 뭐하지 카드는 그림이 왼쪽에 있고, 그림의 왼쪽 여백과 그림 · 글자 사이가 모두 50이다. `homeCardBase`의 `.even` 규칙 하나가 정하므로 지점 CSS에는 `left`를 적지 않는다. 인사동 · 혜화의 글자 묶음(`.quickCopy`)만 지점 CSS에서 같은 값을 쓴다.
  - **화성만 예외로 750 · 540 · 540(♿ 706 · 540 · 540)이다.** 첫 카드의 교통상황 배치가 넓은 폭을 필요로 한다. `wide`(750)와 `narrow`(540) 클래스를 쓴다.
  - 흰색 뷰 안의 둘째 줄(제주공항 · 여객터미널 · 롯데월드몰)은 폭이 좁아 지점 CSS에서 따로 정한다.
- 크기를 바꿀 때는 `homeCardBase.module.css`의 `row`에 있는 `--home-card-height` · `--home-card-art` · `--home-card-even`을 고친다. 두 번째와 세 번째 카드의 그림 크기는 `narrow`에 있다. 화성 · 둘째 줄의 지점 CSS는 그림의 `left`와 글자 위치를 정한다. 단, 화성 이벤트 그림(`.eventsArt`)은 조각을 겹쳐 그린 것이라 크기를 따로 맞춰야 한다.
- 높이를 바꾸면 ♿ 화면의 검색창 · 카드 · 흰색 뷰의 위치도 지점마다 다시 맞춰야 한다. 검색창을 옮기면 키보드 위치(각 홈의 `FloatingKeyboard`의 `top`)도 함께 옮긴다.
- 카드 줄의 위치는 `row` 클래스에 있다. **줄의 양 끝은 아래 흰색 버튼 뷰의 양 끝(135 ~ 2024)과 맞춘다.** 모든 지점이 함께 쓰고, ♿에서는 지점 CSS가 흰색 뷰에 맞춰 옮긴다.
- 흰색 버튼 뷰의 바탕은 모든 지점이 **흰색 70%(`rgba(255, 255, 255, 0.7)`)**로 같다 (2026-12-28). 색은 각 홈 CSS의 `.panel` · `.gridCard`에 있다.
- 제주공항 · 여객터미널은 카드가 두 줄이다. 위 줄은 흰색 뷰의 끝에 맞추고, 흰색 뷰 안의 둘째 줄은 안쪽으로 여백을 둔다 (`.cardsMid`).
- 롯데월드몰도 카드가 두 줄이다. 둘째 줄은 여기는 롯데 · 안녕 롯데 · 오늘의 사연이다.
- 고친 뒤에는 `tests/e2e/homeCards.spec.ts`로 확인한다.
- 인사동 · 혜화는 카드 안 배치가 달라 **배경색 · 줄 위치 · 그림 크기만** 가져온다.
- **둘째 · 셋째 카드의 배경색은 혜화만 빼고 모든 지점이 같다 (2026-12-21).** 화성 · 롯데도 같고, 제주공항 · 여객터미널의 둘째 줄과 ♿도 같다. 뭐하지(첫 번째)는 `#F5F1EF`이고, 롯데는 `#E5E9F8`를 쓴다.
  - 혜화는 세 장 모두 자기 색을 쓴다: 뭐하지 `#F4EBFF`, 둘째 `#D0E6FF` 60%, 셋째 `#FFD3D3` 60% (`HyehwaHome.module.css`). 롯데월드몰 둘째 줄(여기는 롯데 · 안녕 롯데 · 오늘의 사연)은 롯데 시안의 색을 쓴다.

### 언어 선택 (`components/language`)
- **언어를 추가하거나 이름을 바꿀 때는 `languages.ts`의 `LANG_META` 한 곳만 고친다.** 언어 선택 화면과 홈의 언어 버튼이 함께 바뀐다.
- 고르는 동작과 통계는 `useLanguagePicker`에 있다.
- 모든 지점이 `LanguagePicker` 하나를 쓴다. 본문만 그리고, 헤더와 배너는 지점 화면이 그린다.
  - `labels`: 제목 두 줄을 지점에서 정할 때 준다. 없으면 시트의 `Language_Now_Language` · `Language_Target_Language`를 쓴다.
  - `shift`: ♿에서 본문을 내릴 높이. 화면 틀이 내려 주는 제주 · 롯데 · 혜화는 주지 않는다.
  - `notoCards`: 카드 글꼴이 Noto Sans인 오색 · 화성에서 켠다.
- 고친 뒤에는 `tests/e2e/language.spec.ts`로 여섯 지점을 확인한다.

### 환율 (`components/exchange`)
- 환율이 있는 모든 지점이 `ExchangePanel`을 쓴다. 본문(탭 · 실시간 환율 · 계산기)만 그린다.
- 오색 · 화성은 배경 · 헤더 · 배너와 ♿ 위치를 맞춰 주는 `ExchangePage`로 감싸 쓴다.
- 제주만 자기 스타일을 `styles`로 넘긴다. 공통 CSS를 고쳐도 제주에는 반영되지 않는다.
- `tabClips`는 탭마다 고객용 화면 영상이 있는 지점(인사동 · 제주)에서만 켠다. 영상이 없는 지점에서 켜면 기본 영상으로 바뀐다.
- `sheetFieldLabels`를 켜면 '금액' · '환전'도 시트 문구를 쓴다. (오색)
- 글꼴과 위치는 `--exchange-*` 변수로 바꾼다. 예: `ExchangePage.module.css`
- 금액은 9자리까지 입력되고, 원화 결과는 소수점 없이 보여 준다.
- ⚠️ 탭 이름의 시트 키 순서가 지점마다 다르다. 제주는 `Exchange_tab_1`이 계산기이고, 다른 지점은 실시간 환율이다. `tabKeys`로 받는다.
- 고친 뒤에는 `tests/e2e/exchange.spec.ts`로 네 지점을 확인한다.

### 이벤트 (`components/events`)
- `EventsPage`(인사동 · 오색 · 화성 · 혜화)는 화면 전체다. 지점마다 다른 값과 MBTI 결과 창은 `site`로 넘긴다. MBTI 결과 창 `MbtiResultsCard`는 인사동 · 혜화가 함께 쓴다.
  - `credit`을 주면 QR 줄 대신 그 출처 문구를 목록 · 상세 · MBTI에 모두 그린다. (혜화: KOPIS 출처, **표시 의무**라 시트로 바꾸지 않는다)
  - `pageSize`를 주면 목록을 그 수만큼 받는다. 기본은 30건이다. (혜화: 공연이 100건을 넘어 500)
  - `promo`를 주면 상점 검색 배너 대신 그린다. (인사동: 한복 촬영 배너)
  - `zoomsQr`를 켜면 목록의 QR을 눌러 확대할 수 있다. (인사동)
  - 지점 CSS에 `.track`이 없으면 브라우저 스크롤바를 쓴다. `.lowEvents`가 없으면 ♿ 배치를 지점의 화면 틀에 맡긴다. (둘 다 인사동)
  - ▲▼ 버튼은 목록이 화면보다 길 때만 나온다.
- 제주는 화면 틀 · 음성 안내 · ♿ 배치가 달라 화면을 따로 그린다. 동작은 `useEventsScreen`(목록 · 상세 · 탭)과 `useMbtiPicker`(MBTI), 문구는 `eventSheetText`를 함께 쓴다.
- CSS도 나눠 쓴다. 공통 파일을 먼저, 지점 파일을 나중에 import하므로 둘이 다르면 지점 값이 이긴다.
  - `EventsPage.module.css`: 인사동 · 오색 · 화성 · 혜화. 카드, MBTI, QR 확대창의 같은 규칙이 있고, 지점 CSS에는 위치 · 글꼴 · 색만 있다.
  - `eventList.module.css`: 제주 · 롯데의 탭, 분류 줄, 카드 목록.
  - 선택된 상태의 색처럼 기본 규칙을 덮는 값은 기본 규칙과 같은 파일에 둔다. 공통 파일에 두면 지점의 기본 규칙에 진다.
- 카테고리를 고를 때 고객용 화면 영상을 바꾸는 것은 제주만 한다. 공통 코드에 넣으면 영상이 없는 화성은 기본 영상으로 바뀐다.
- 상세의 소개글이 길면 포스터 높이 안에서 스크롤된다.
- 고친 뒤에는 `tests/e2e/events.spec.ts`로 다섯 지점을 확인한다.

### 교통안내 (`components/transport`)
- `TransportPanel`(인사동 · 혜화)은 탭 3개와 본문이다. 헤더와 왼쪽 버튼은 지점 화면이 그린다. 지하철 노선도와 종로Pick 안내는 두 지점이 같다.
- 지점마다 다른 것은 `site`로 넘긴다: 지하철 · 버스 줄, 지도 그림, 설치장소(`mapFooter`), 주변 공영주차장(`parkingLots`).
- 혜화는 설치 위치가 정해지지 않아 `mapFooter`가 없다. 정해지면 `HyehwaTransport.tsx`에 `mapFooter`를 넣고, 지도에도 표시한다.
- 혜화 지도는 `npx electron scripts/make-hyehwa-map.mjs`로 만든다. 키오스크 위치는 그 파일의 `KIOSK`에 적는다. 길 정보는 OpenStreetMap이라 **지도 안의 출처 표시를 지우면 안 된다.** 인사동 지도는 변경 금지(CC BY-NC-ND)라 그림을 가져다 쓰지 않는다.
- 오색 · 화성은 내용이 달라 화면을 따로 그린다.
- 고친 뒤에는 `tests/e2e/transport.spec.ts`로 두 지점을 확인한다.

### AR 촬영 (`layouts/photo`)
- `PhotoWorkflow`를 모든 지점이 함께 쓴다. 지점마다 다른 헤더 · 배경 · 배너 · 기능은 `photoChrome.tsx`에서 정한다.
- 혜화(2026-12-30)는 인사동과 같은 흐름이다: 의상 선택 → 10초 뒤 촬영 → 틀린그림찾기 → 저장 QR. 다른 점은 굿즈제작 버튼이 없는 것이다 (인사동 상점으로 가는 QR이라서).
- 색은 `--kiosk-primary`를 따른다. 나머지는 지점의 Kiosk가 변수로 준다: `--photo-accent`(결과 화면), `--photo-pale`(고른 의상의 바탕), `--cam-band`(촬영 안내 팝업의 띠). 예: `HyehwaKiosk`의 `PHOTO_THEME`
- 촬영 안내 팝업은 롯데 · 혜화가 `CamPopup`(문구가 언어를 따라감), 나머지는 문구가 박힌 그림을 쓴다.
- ⚠️ 롯데 · 혜화는 같이찍기 캐릭터 코드(`aiCompanion`)가 아직 없다. 롯데는 기본값(인사)으로 합성되고, 혜화는 같이찍기 버튼을 숨긴다. 코드가 나오면 `kioskLocations.ts`에 넣고 `RichHanbokSelect`의 `hidesTogether`에서 혜화를 뺀다.
- 고친 뒤에는 `tests/e2e/hyehwaPhoto.spec.ts`와 `banner.spec.ts`로 확인한다.

### 오늘의 사연 (`components/stories`)
- 목록 · 없음 · 보기 화면을 모두 그린다. 지점마다 다른 것은 `StoriesSite`로 넘긴다: 화면 틀, 지점 이름, 보기 화면의 색(`--story-*`), 음성 키.
- 목록의 강조색은 테마의 `--kiosk-primary`를 따른다. 보기 화면은 롯데가 먹색 바탕, 혜화가 메인색 바탕이다.
- 사연을 쓰는 지점 번호는 `src/shared/config/stories.ts` 한 곳에 있다. ⚠️ **서버에도 같은 지점이 허용되어 있어야 한다.** 허용되지 않은 지점은 늘 "아직 사연이 없습니다"로 나온다.
- 고친 뒤에는 `tests/e2e/stories.spec.ts`로 확인한다.

### 안녕 '…' (`components/hello`)
- `HelloTopics`는 세 주제를 카드 하나에 모두 보여 준다. 길면 카드가 스크롤된다.
  - `rows`(취미생활): 글과 사진이 좌우로 번갈아 나온다. `gallery`(건강습관): 사진 세 장 아래에 글이 이어진다.
  - 하단 해시태그 줄은 `footer`로 넘긴다. 자리와 크기는 `--hello-*` 변수로 준다.
- `HelloPanel`은 오색 · 화성의 본문 전체다. 인사동 · 제주는 소개 탭과 해시태그 줄을 자기 화면에서 그린다.
- 오색 · 화성 시안은 주제마다 소제목 탭이 있었지만, 2026-12-23에 인사동 · 제주와 같은 배치로 바꿨다.
- 글의 제목: 인사동은 주제 이름(K-POP), 나머지는 한 줄 소개(K-POP 댄스로 에너지를 충전해요!)다.
- 롯데의 안녕 '로시'는 구성이 달라 따로 둔다.
- 고친 뒤에는 `tests/e2e/hello.spec.ts`로 네 지점을 확인한다.

### 제주 운항표 (`layouts/jeju`)
- 여객터미널(선박)과 공항(항공)의 같은 모양은 공통 CSS에 있다: 운항정보 화면은 `jejuTimetable.module.css`, 홈 안내판은 `jejuHomeBoard.module.css`. 열 구성이 달라 화면 코드는 따로 둔다.
- 고친 뒤에는 `tests/e2e/timetable.spec.ts`로 확인한다. 운항 데이터를 테스트가 직접 넣어 준다.

### 지역화폐 (`components/localpay`)
- `LocalpayPage.module.css`는 오색 · 화성 지역화폐 화면의 탭 · 글자 · 온누리상품권 탭의 모양이다 (2026-12-23). 색은 테마의 `--kiosk-primary` · `--kiosk-secondary`를 따른다. 스크롤 영역의 위 · 아래 위치와, 지역 화폐(오색전 · 희망화성) 탭의 모양만 지점 CSS에 둔다.
- `ONNURI_COPY`(`onnuriCopy.ts`)는 온누리상품권의 8개 언어 문구다. 오색 · 화성이 함께 쓰고, 각자 자기 시트 문구를 그 위에 덮는다. **고치면 두 지점이 함께 바뀐다.**
- `renderRich` · `renderHeading`(`richText.tsx`)은 `**굵게**`와 제목 끝의 '이란?'을 그린다.
- 화면 배치와 지점 화폐(오색전 · 희망화성지역화폐)는 지점마다 따로 둔다. 제주는 문구와 구성이 달라 쓰지 않는다.

### 그 밖의 화면 부품

| 이름 | 하는 일 | 쓰는 곳 |
|---|---|---|
| `KioskScreenImage`의 `KioskArtboard` | 2160×3840 화면 틀 | 모든 지점 |
| `EventDetailScreen` | 이벤트 상세 | 인사동 · 오색 · 화성 · 제주 · 롯데 |
| `ImageLightbox` | 사진 크게 보기 | 인사동 · 오색 · 화성 · 제주 · 롯데 · 혜화 |
| `DonationView` | 기부 화면 | 인사동 · 오색 · 화성 · 제주 · 혜화 |
| `SearchIcon` | 검색창 돋보기 | 인사동 · 오색 · 화성 · 혜화 |
| `SpotMap` | 관광지 지도 | 인사동 · 오색 · 제주 · 롯데 · 혜화 |
| `AirportDirections` | 길안내 | 오색 · 제주 (롯데는 스타일만) |
| `CourseSpotCard` | 코스의 장소 카드 | 오색 · 제주 |
| `ShopCard` | 매장 카드 | 제주 · 롯데 |
| `TabRow` | 탭 줄 | 제주 · 롯데 |
| `ChosungRow` | 초성 줄 (ㄱ ㄴ ㄷ …) | 제주 · 롯데 |
| `PromoBanner` | 가상 한복 배너 (`BannerSlot`에 서버 배너를 넣은 것) | 오색 · 화성 |
| `PageBg` | 페이지 배경 그림 | 인사동(위드마켓) · 오색 · 화성 |
| `RatingStar` | 별점의 별 하나 | 인사동 · 오색 · 화성 · 제주 · 혜화 |
| `ZoomableImage` | 확대되는 그림 | 인사동 · 오색 · 화성 |
| `NavMenu` (`components/navMenu`) | 오른쪽에서 열리는 전체 메뉴 | 롯데 |
| `pill.module.css` | 알약 모양 탭 버튼의 스타일 | 제주 · 롯데 |
| `WeekWeatherPanel` (`components/weather`) | 홈 날씨 카드가 여는 주간 날씨 (6행 × 3칸, 닫기 탭, 출처). 칸 제목과 칸 내용은 지점이 넘긴다 — 제주는 세 지역, 롯데는 오전 · 오후 · 최저/최고 | 제주 · 롯데 |
| `LineIcon` | 한 가지 색 아이콘 (SVG를 마스크로 써서 `--kiosk-primary`로 칠함) | 코스 결과 (인사동 · 오색 · 혜화 · 롯데) |

### `TaxfreePanel` — TAX-FREE
흰 카드와 탭 3개(환급 신청 · 소개 · 가맹점). 헤더와 배너는 지점 화면이 그린다.

- 탭의 위치 · 글자 크기 · 테두리는 `--taxfree-*` 변수로 바꾼다.
- `tabClips`는 탭마다 고객용 화면 영상이 있는 지점(인사동)에서만 켠다. 영상이 없는 지점에서 켜면 기본 영상으로 바뀐다.
- 제주는 음성 안내가 있어 따로 둔다.
- ⚠️ `variant`는 가맹점 화면에 적힌 **연락처**를 고른다. `insadong`은 인사전통문화보존회, `wit`은 WIT GLOBAL이다.
- `wit`에는 한국어 이미지가 아직 없어 한국어에서도 영어 이미지가 나온다 (`assets/photos/taxfree-wit/pages/tab3-ko.png`를 넣으면 바뀐다).

### `WebScreen` · `ShopSearch` · `ListSearch` — 웹 화면과 검색
`WebScreen`과 `ShopSearch`에는 화면 틀(`JejuPageFrame` · `LottePageFrame`)을 `Frame`으로 넘긴다.

- `WebScreen`(`components/web`): 사이트 하나, 또는 탭으로 나뉜 여러 사이트. 사이트 안의 스크롤바 색은 `scrollbarColor`로 준다.
- `WarmLayer`(`components/web`): 웹 화면을 미리 띄워 두고 숨기는 틀. 인사동 · 오색 · 제주의 위드마켓 · TAX-FREE · 기부 · 탐나오와 혜화의 TAX-FREE가 쓴다. 웹 화면은 CSS로 숨겨도 홈 위에 그려지므로 크기를 0으로 줄인다. 고친 뒤에는 `tests/e2e/warmLayers.spec.ts`로 확인한다.
- `EmbedBody`(`components/web`): 인사동 · 오색 · 혜화 위드마켓의 웹 본문 (흰 상자, 사이트가 없을 때 안내 문구). 위 · 아래 위치는 `className`으로 지점이 준다. 헤더 · 왼쪽 버튼 · 배너는 지점 화면(`InsadongWebScreen` · `OsanWebScreen` · `HyehwaMarket`)이 그린다.
- `ShopSearch`(`components/search`): 문구 · 아이콘 · 상세 링크는 `SearchSite`로 넘긴다. 예: `jeju/jejuSearch.ts`, `lotte/lotteSearch.ts`
- `ListSearch`(`components/search`): 인사동 · 오색 · 화성 · 혜화의 검색. 본문만 그리고, 헤더와 배경은 지점 화면이 그린다. 지점마다 다른 값은 `--search-*` 변수로 준다.
- `HomeSearchRow`: 여섯 지점 홈의 검색줄. 색은 `--kiosk-primary`를 따르고, 위치가 다르면 지점 홈 CSS에서 `--search-*` 변수로 준다. **줄을 옮기면 같은 홈의 `FloatingKeyboard`의 `top`도 함께 옮긴다.** 고친 뒤에는 `tests/e2e/homeSearch.spec.ts`로 확인한다.
- `useSearchTyping`: 검색창의 글자와 화면 키보드를 함께 다룬다. 새 검색창을 만들 때 쓴다.
- `useNow`(`components/useNow.ts`): 지금 시각. 30초마다 다시 읽고, 날짜만 쓰는 화면은 `useNow(60_000)`으로 1분마다 읽는다. 모든 홈과 헤더 · 사연 · 롯데 상영 시간표가 쓴다 (2026-12-23).
- `useHomeSearch`: 홈 검색창. Enter를 누르면 통계를 남기고 검색 화면으로 넘어간다. 인사동 · 오색 · 화성 · 혜화가 쓴다.
- 화성의 웹 화면(`HwaseongWebScreen`)은 ▲▼ 버튼과 사이트 CSS 주입이 있어 따로 있다.

### `course/` — 뭐하지 (AI 코스 추천)
코스 선택 · 질문 화면(`CourseBuilder`)과 추천 결과(`CourseResult`). 두 화면 모두 `POST /api/courses/recommend`를 키오스크의 지역으로 부른다.

```tsx
<CourseBuilder controller={controller} site={HYEHWA_COURSE} />
```

- 지점마다 다른 것은 `CourseSite` 하나로 넘긴다: 화면 틀, 즐길 거리 분류, 추천코스별 기본 분류, 상세 정보.
- 예: `insadong/insadongCourse.tsx`, `hyehwa/hyehwaCourse.tsx`, `osan/osanCourse.tsx`
- 연한 배경색은 `--course-tabs` · `--course-rail`로 바꾼다.
- 오색시장이 쓰는 기능은 `CourseSite`의 선택 항목이다. 다른 지점도 켜면 쓸 수 있다.

| 항목 | 내용 |
|---|---|
| `asksTransport` | 이동수단을 묻고 API와 QR에 보낸다 |
| `bareParty` | 방문 인원 버튼에 숫자만 적는다 |
| `lowTwoPages` | ♿에서 질문과 즐길 거리를 두 페이지로 나눈다 |
| `themeRefresh` | 추천코스 결과에 새로고침 버튼을 둔다 |
| `chainStops` | 장소 상세에서 다음 장소로 이어진다 |

- 커스텀 코스 카드는 `CourseCard`다. 뭐하지의 '나만의 코스'와 혜화 꿀Pick의 뭐먹지 · 뭐사지가 함께 쓴다.
- 다른 화면에서 추천코스의 질문 화면을 바로 열려면 `aiStore`의 `openThemeFrom(코스, 돌아갈 화면)`을 부르고 `ai_search`로 이동한다. 그 질문 화면의 뒤로는 부른 화면으로 돌아간다. (혜화 꿀Pick: 뭐먹지 → `food`, 뭐사지 → `shop`)
- 제주와 롯데의 뭐하지는 API와 질문이 달라 따로 둔다.

### 공용 아이콘 (`assets/icons/common`)
모든 지점이 같은 그림을 쓰는 홈 버튼이다. **지점 폴더에 복사본을 만들지 않는다.** 파일 하나를 바꾸면 모든 지점이 함께 바뀐다.

| 파일 | 버튼 | 쓰는 곳 |
|---|---|---|
| `common-exchange` | 환율 | 인사동 · 오색 · 화성 · 제주 |
| `common-map` | 지도 | 인사동 · 오색 |
| `common-transport` | 교통안내 | 인사동 · 오색 · 혜화 |
| `common-taxfree` | TAX-FREE | 인사동 · 오색 · 화성 · 제주 · 혜화 |
| `restroom` | 화장실 | 전체 |

```tsx
commonIconUrl('common-exchange')
```

- 화성의 전국도로교통상황은 대중교통이 아닌 도로 정보라 자동차 그림을 그대로 쓴다.

## 3. 함수

| 이름 | 파일 | 하는 일 |
|---|---|---|
| `formatDate` | `kioskDate.ts` | `2026-12-16(Wed)` — 하위 화면 헤더 |
| `formatDateTime` | `kioskDate.ts` | `2026-12-16(Wed)  ㅣ  06:00` — 홈 헤더 |
| `langCode` | `langCode.ts` | 언어 버튼 글자. `ja` → `JP`, `zh` → `CN` |
| `barrierFreeTitle` | `barrierFree.ts` | ♿ 안내줄 문구 |
| `useFitText` | `fitText.ts` | 긴 번역문을 칸에 맞게 줄임 |
| `useHeaderPush` | `headerPush.ts` | 헤더 설명이 여러 줄이면 본문을 아래로 밀어냄 |
| `hashPill` | `hashPill.ts` | 해시태그를 `#` 하나로 정리 |
| `spotCoords` | `spotCoords.ts` | 매장의 지도 좌표. 없으면 `null` |
| `useHideEmbedScrollbars` | `useHideEmbedScrollbars.ts` | 웹 화면 안의 스크롤바를 숨김 (`TaxfreePanel` · 제주 TAX-FREE) |
| `leadingChosung` | `@renderer/lib/chosung` | 이름의 첫 초성. `까페` → `ㄱ` |
| `pick` | `@renderer/lib/i18n` | 언어별 값 고르기. 없으면 한국어, 그것도 없으면 첫 값. 파일마다 따로 만들지 않는다 |

## 4. 화면 키보드 (`components/keyboard`)

| 이름 | 하는 일 |
|---|---|
| `FloatingKeyboard` | 검색창 아래에 뜨는 키보드 |
| `HangulComposer` | 자모를 한글로 조합 (`hangul.ts`) |
| `typeKey` | 누른 키 하나를 입력값에 반영 |
| `searchIconProps` | 키보드가 열려 있어도 돋보기를 누를 수 있게 함 (`searchIcon.ts`) |

새 검색창은 `useSearchTyping`을 쓴다 (`components/search`). 글자 입력과 키보드 여닫기를 맡고, Enter를 눌렀을 때의 동작만 화면에서 정한다.

```tsx
const { query, typing, openKeyboard, closeKeyboard, applyKey } = useSearchTyping('', (text) => {
  // 이 화면에서 Enter가 할 일
});
```

- 앱의 모든 매장 · 장소 검색창이 이것을 쓴다. 제주 렌트카 · 항공편과 롯데 층별 안내도 같다. 검색어를 지울 때는 `clear`를 쓴다. (예: 항공편의 탭 전환)
- 고친 뒤에는 `tests/e2e/typing.spec.ts` · `search.spec.ts` · `jeju.spec.ts`로 확인한다.

## 5. 음성 안내 (`components/voice`)

제주 · 롯데가 쓴다. 화면에서 주로 쓰는 것은 두 가지다.

- `useVoiceIntro(keys)` — 화면이 열릴 때 읽을 문구를 등록한다. 문구는 시트의 키로 적는다.
- `VoiceToggle` — 음성 켜기 · 끄기 버튼 (제주, 촬영 화면). 롯데는 `LotteVoiceButton`을 쓴다.

`useJejuVoice`는 이름과 달리 롯데도 함께 쓴다. 지점의 Kiosk 컴포넌트에서 한 번만 부른다.

### 키패드 · 손 인식
- `components/keypad` — 물리 키패드로 화면을 움직이는 기능. 제주 · 롯데가 쓴다. `useJejuKeypad`는 이름과 달리 롯데도 쓴다.
- `components/handTracking` — 카메라에서 손을 찾는 기능. FillMe와 제주 모션 게임이 쓴다.

## 6. FillMe — AI 손톱 건강 분석 (`src/layouts/fillme`)

제주 · 롯데 · 혜화가 한 벌을 같이 쓴다. 지점마다 다른 값은 `venue`로 넘긴다.

| `venue` 항목 | 내용 |
|---|---|
| `Frame` | 지점의 화면 틀 (예: `JejuPageFrame`) |
| `voiceIntros` | 단계별 음성 키. 음성이 없으면 `null` |
| `share` | QR로 받는 결과 이미지의 지점 이름과 색 |
| `vars` | 화면 색상. 적지 않으면 제주 색을 쓴다 |

- 지점 설정: `jeju/JejuFillme.tsx` · `lotte/LotteFillme.tsx` · `hyehwa/HyehwaFillme.tsx`
- 새 지점에 붙일 때는 `HyehwaFillme.tsx`를 참고한다.
- 고친 뒤에는 `tests/e2e/fillmeFlow.spec.ts`로 세 지점의 전체 흐름을 확인한다.

## 7. 옮겨진 파일

예전 위치를 쓰는 브랜치는 아래에 맞춰 고친다.

| 예전 위치 | 지금 위치 |
|---|---|
| `layouts/insadong/keyboard` | `layouts/components/keyboard` |
| `layouts/jeju/voice` | `layouts/components/voice` |
| `layouts/jeju/fillme` · `layouts/lotte/fillme` | `layouts/fillme` |
| `insadong/barrierFree.ts`의 `barrierFreeTitle` | `layouts/components/barrierFree.ts` |
| `layouts/components/eventSheetText.tsx` | `layouts/components/events/eventSheetText.tsx` |
| `jeju/JejuSpotMap` · `JejuCourseSpotCard` · `JejuAirportDirections` · `JejuShopCard` | `layouts/components/`의 `SpotMap` · `CourseSpotCard` · `AirportDirections` · `ShopCard` |
| `jeju/JejuTabRow` · `JejuChosungRow` · `lotte/LotteChosungRow` | `layouts/components/`의 `TabRow` · `ChosungRow` |
| `jeju/JejuHanbokSelect` | `layouts/photo/RichHanbokSelect` |
| `insadong/ZoomableImage` · `jeju/webviewCss` | `layouts/components/` |
| `jeju/JejuPill.module.css` | `layouts/components/pill.module.css` |
| `jeju/JejuWebScreen` | `layouts/components/web/WebScreen` |
| `jeju/JejuSearch` · `lotte/LotteSearch` | `layouts/components/search/ShopSearch` |
| `insadong/InsadongAiCourse` · `InsadongAiCourseResult` | `layouts/components/course/`의 `CourseBuilder` · `CourseResult` |
| `FlowLanguagePicker` · `FixedLanguagePicker` | `layouts/components/language/LanguagePicker` |
| `PillExchange` · `BoxExchange` | `layouts/components/exchange/`의 `ExchangePanel` (오색 · 화성의 화면 틀은 `ExchangePage`) |
| `jeju/keypad` | `layouts/components/keypad` |
| `insadong/SpotDetailCard` · `insadong/InsadongListScreen.module.css` | `layouts/components/shops/`의 `SpotDetailCard` · `PlaceList.module.css` |
| `jeju/games/motion/HandTracker` · `FrameSource` | `layouts/components/handTracking` |

## 8. 일부러 합치지 않은 것

- **홈 화면 전체** — 지점마다 내용이 많이 달라, 합치면 지점별 조건문만 늘어난다.
- **여기는 OO** — 관광명소 지도(`AttractionGrid`)만 인사동 · 오색 · 혜화가 함께 쓴다. 나머지는 지점마다 내용이 다르다.
- **화성 도와줘 · 화장실** — 모양은 `PlaceList`를 쓰고 동작은 `HwaseongHelp`에 따로 둔다.
  - 매장 데이터에 2차 분류가 없어 매장 이름으로 탭을 나눈다. `useShopList`는 2차 분류로만 나눈다.
  - '상인회' 탭이 전체 보기이고, 카드에 사진 1장과 전화번호가 나온다.
  - 데이터에 2차 분류가 들어오면 인사동처럼 `ShopList`의 `fixedTabs`로 옮기는 것을 검토한다.
- **화성 전국시장 · 전국 휴게소** — 매장 API가 아니라 앱에 들어 있는 시트 데이터를 쓰고, 여러 지역을 한 탭으로 묶는다. 두 화면은 `HwaseongMarketList`를 함께 쓴다.
- **제주 도와줘** — 화면 구성이 달라 `JejuHelp`에 따로 둔다. 인사동 · 오색 · 혜화는 `ShopList`, 롯데는 `useShopList`를 쓴다.
- **AI 검색** — 이름은 비슷하지만 내용이 다르다.

## 9. 공통 컴포넌트를 추가하거나 고칠 때

1. 두 지점 이상에서 실제로 같은 코드가 반복될 때만 옮긴다.
2. 지점마다 다른 값은 props로 받는다. 공통 파일 안에 지점 이름으로 조건문을 넣지 않는다.
3. 쓰는 지점의 화면을 일반 모드와 ♿ 모드에서 모두 확인한다.
4. 이 문서의 표도 함께 고친다.
