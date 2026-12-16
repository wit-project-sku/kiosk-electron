# 코드 컨벤션

팀원 모두가 같은 방식으로 코드를 쓰고 리뷰하기 위한 기준이다. TypeScript·React의 일반적인 컨벤션을 바탕으로, 이 저장소의 ESLint·Prettier·tsconfig 설정에 맞췄다.

- **새로 쓰거나 수정하는 코드부터** 적용한다. 컨벤션만 맞추려고 기존 코드를 한꺼번에 고치지 않는다.
- 이 문서와 자동화 설정(ESLint·Prettier·tsconfig)이 다르면 설정을 따르고, 이 문서를 고친다.
- **(권장)** 표시가 있는 항목은 이유가 있으면 따르지 않아도 된다. 표시가 없으면 필수이며, 리뷰에서 수정을 요청한다.
- 앱 구조와 폴더 설명은 [ARCHITECTURE.md](ARCHITECTURE.md)를 본다.

## 1. 기본 원칙

1. **읽기 쉬운 코드가 먼저다.** 짧고 기교 있는 코드보다 의도가 드러나는 코드를 쓴다.
2. **필요한 만큼만 만든다.** 쓰는 곳이 없는 옵션이나 추상화를 미리 만들지 않는다.
3. **실제로 반복될 때 공통화한다.** 모양만 비슷하고 바뀌는 이유가 다른 코드는 합치지 않는다.
4. **한 변경에는 한 가지 목적만 담는다.** 기능 추가와 무관한 리팩터링은 나눈다.

## 2. 포맷

포맷은 Prettier가 정한다. 리뷰에서 포맷을 논의하지 않는다.

| 항목 | 규칙 |
|---|---|
| 들여쓰기 | 공백 2칸 |
| 한 줄 길이 | 100자 |
| 따옴표 | 작은따옴표 |
| 세미콜론 | 사용 |
| 후행 쉼표 | 사용 |
| 화살표 함수 괄호 | 항상 사용 — `(x) => x` |
| 줄바꿈 문자 | LF |

`npm run format`은 `src` 전체를 고친다. 무관한 파일이 diff에 섞이지 않도록 수정한 파일만 포맷한다.

```bash
npx prettier --write src/path/to/File.tsx
```

## 3. 이름 짓기

| 대상 | 규칙 | 예 |
|---|---|---|
| 변수·함수 | camelCase | `shopList`, `loadBanners` |
| 컴포넌트·클래스 | PascalCase | `LotteHome`, `HeightRepository` |
| 타입·인터페이스 | PascalCase, `I`·`T` 접두사 없음 | `KioskBanner` |
| 모듈 수준 고정 상수 | UPPER_SNAKE_CASE | `KIOSK_LOCATIONS` |
| 훅 | `use` + 동작·대상 | `useKioskCamera` |
| CSS Modules 클래스 | camelCase | `.bgImage` |

- 이름만 보고 역할을 알 수 있게 짓는다. `data`, `temp`, `info`처럼 뜻이 넓은 이름은 피한다.
- 함수 이름은 동사로 시작한다. 예: `getShop`, `parseNotice`, `createLogger` (권장)
- 불리언은 `is`, `has`, `can`, `should`로 시작한다. (권장)
- 이벤트 props는 `onSelect`, 그것을 처리하는 함수는 `handleSelect`로 짓는다. (권장)
- 시간·길이 값에는 단위를 붙인다. 예: `timeoutMs`, `heightCm`
- 널리 쓰이는 약어(`id`, `url`, `api`)가 아니면 줄여 쓰지 않는다.

### 파일 이름

| 파일 | 규칙 | 예 |
|---|---|---|
| React 컴포넌트 | PascalCase | `LotteHome.tsx` |
| 컴포넌트 스타일 | 컴포넌트와 같은 이름 | `LotteHome.module.css` |
| 클래스 | PascalCase | `BannerService.ts` |
| 훅 | camelCase | `useWeatherSync.ts` |
| Zustand store | camelCase + `Store` | `bannerStore.ts` |
| 유틸·설정 | camelCase | `kioskLocations.ts` |
| IPC 처리기 | `<도메인>.handlers.ts` | `display.handlers.ts` |
| 단위 테스트 | `<대상>.test.ts`, 웹 타입이 필요하면 `.web.test.ts` | `kioskSetup.test.ts` |
| E2E 테스트 | `<대상>.spec.ts` | `siteSwitcher.spec.ts` |

## 4. TypeScript

- `any`를 쓰지 않는다. 타입을 모르는 값은 `unknown`으로 받아 확인한 뒤 쓴다.
- `as` 단언과 `!`는 타입으로 표현할 수 없을 때만 쓰고, 안전한 이유를 주석으로 남긴다. `as const`는 자유롭게 쓴다.
- 타입만 가져올 때는 `type`을 붙인다. 예: `import type { Shop } from '@shared/types/shop'`
- 객체 모양은 `interface`, 유니언·조합 타입은 `type`으로 선언한다. (권장)
- `enum` 대신 문자열 리터럴 유니언이나 `as const` 객체를 쓴다. (권장)
- export하는 함수에는 반환 타입을 적는다. (권장)
- 쓰지 않는 변수와 import는 지운다. 시그니처 때문에 남겨야 하는 인자는 `_`로 시작한다.

```ts
// 나쁜 예
function getName(payload: any) {
  return payload.user.name;
}

// 좋은 예
interface UserPayload {
  user: { name: string };
}

export function getUserName(payload: UserPayload): string {
  return payload.user.name;
}
```

### import·export

- 이름 있는 export만 쓴다. `export default`는 도구가 요구하는 설정 파일에서만 쓴다.
- 다른 영역의 파일은 별칭(`@main`, `@renderer`, `@layouts`, `@shared`)으로, 같은 폴더의 파일은 상대 경로로 가져온다.
- 순서는 외부 패키지 → 별칭 → 상대 경로 → 스타일로 한다. (권장)

## 5. 함수와 데이터

- `const`를 기본으로 쓰고, 재할당이 필요할 때만 `let`을 쓴다. `var`는 쓰지 않는다.
- 비교는 `===`와 `!==`로 한다. `null`과 `undefined`를 함께 확인하는 `== null`은 허용한다.
- 기본값은 `||`보다 `??`를 쓴다. `0`, `''`, `false`가 유효한 값일 수 있다.
- 인자로 받은 객체·배열과 상태를 직접 바꾸지 않고 새 값을 만든다.
- 예외 상황은 먼저 반환해서 중첩을 줄인다.
- 뜻이 있는 숫자와 문자열은 이름 있는 상수로 뺀다.
- 함수는 50줄, 파일은 400줄 안팎을 기준으로 하고 800줄을 넘기 전에 나눈다. (권장)
- 매개변수가 4개 이상이면 객체로 받는다. (권장)

```ts
const IDLE_TIMEOUT_MS = 180_000;

// 원본을 바꾸지 않는다
const nextItems = items.map((item) => (item.id === id ? { ...item, selected: true } : item));

// 먼저 반환한다
function getShopName(shop: Shop | undefined): string {
  if (!shop) return '';
  return shop.name;
}
```

## 6. React

- 함수 컴포넌트와 훅만 쓴다. Error Boundary처럼 클래스가 필요한 경우는 예외다.
- props 타입은 `<컴포넌트>Props`로 선언한다. 해당 파일에서만 쓰면 export하지 않는다. (권장)
- 훅은 컴포넌트나 커스텀 훅의 최상위에서만 호출한다.
- props나 상태로 계산할 수 있는 값은 상태로 따로 저장하지 않는다.
- `useEffect`는 외부 시스템(타이머, 이벤트, 카메라, IPC 구독)과 맞출 때 쓴다. 구독이나 타이머를 만들었으면 정리 함수를 반환한다.
- `exhaustive-deps` 경고를 임의로 끄지 않는다. 꺼야 한다면 이유를 주석으로 남긴다.
- 목록의 `key`에는 고유한 id를 쓴다. 순서가 바뀌는 목록에 배열 index를 쓰지 않는다.
- `useMemo`와 `useCallback`은 비용이 크거나 참조 유지가 필요할 때만 쓴다. (권장)

```tsx
interface ShopCardProps {
  shop: Shop;
  onSelect: (shopId: string) => void;
}

export function ShopCard({ shop, onSelect }: ShopCardProps): ReactElement {
  return (
    <button type="button" className={styles.card} onClick={() => onSelect(shop.id)}>
      {shop.name}
    </button>
  );
}
```

### 상태

- 한 컴포넌트에서만 쓰면 `useState`, 여러 화면이 함께 쓰면 Zustand store에 둔다.
- store에서는 필요한 값만 골라 구독한다. 예: `useBannerStore((s) => s.banners)`

## 7. 스타일

- CSS Modules를 쓴다. 인라인 `style`은 실행 중에 계산되는 값에만 쓴다.
- 공통 색상·간격·글꼴은 `tokens.css`와 테마의 CSS 변수를 먼저 쓴다. 같은 색상 값을 여러 파일에 반복해서 적지 않는다.
- 전역 스타일은 `global.css`에만 둔다.
- `!important`는 외부 라이브러리 스타일을 덮어쓸 때만 쓰고 이유를 남긴다.

## 8. Electron 구조

- 파일·DB·하드웨어·비밀키를 다루는 코드는 `src/main`에 둔다. renderer는 `window.api`로만 접근한다.
- main과 renderer가 함께 쓰는 타입·설정은 `src/shared`에 둔다. `src/shared`에서는 main과 renderer 코드를 가져오지 않는다.
- IPC 채널 이름은 `src/shared/ipc/channels.ts`에 정의하고, 처리기는 `handle()`로만 등록한다.
- 지점마다 다른 값은 화면 코드에 적지 않고 `src/shared/config/kioskLocations.ts`에서 꺼내 쓴다.

## 9. 오류 처리와 로그

- 오류를 조용히 삼키지 않는다. 처리하거나, 로그를 남기거나, 다시 던진다. 의도적으로 무시할 때는 이유를 주석으로 남긴다.
- IPC 결과(`Result`)는 `isOk`로 성공 여부를 확인한 뒤 쓴다.
- 서버 응답, 사용자 입력, 파일 내용은 사용하기 전에 검증한다.
- 손님에게는 이해하기 쉬운 안내를 보여 주고, 기술적인 오류 내용은 로그에만 남긴다.
- main에서는 `createLogger()`를 쓴다. renderer에서는 `console.warn`과 `console.error`만 쓰고, 디버깅용 `console.log`는 커밋하지 않는다.
- 비밀키, 결제 정보, 개인정보를 로그에 남기지 않는다.

## 10. 주석

- 코드가 **무엇을** 하는지보다 **왜** 그렇게 했는지를 적는다.
- 코드를 바꾸면 관련 주석도 함께 고친다.
- 쓰지 않는 코드는 주석으로 남기지 않고 지운다. 이력은 Git에 있다.
- 나중에 할 일은 `// TODO(이름): 내용` 형식으로 적는다. (권장)

## 11. 테스트

- 새 로직에는 단위 테스트를 추가한다. 버그를 고칠 때는 그 버그를 재현하는 테스트를 함께 넣는다.
- 단위 테스트는 `tests/unit/{main,renderer,shared}`, E2E 테스트는 `tests/e2e`에 둔다.
- 테스트 이름에는 조건과 기대 결과를 적는다.
- 내부 구현이 아니라 결과를 검증한다.
- 테스트끼리 실행 순서나 상태에 의존하지 않게 한다.

## 12. Git

### 커밋 메시지

```
<type>(<scope>): <설명>
```

| type | 용도 |
|---|---|
| `feat` | 기능 추가 |
| `fix` | 버그 수정 |
| `refactor` | 동작 변화 없는 구조 개선 |
| `style` | 포맷 등 동작과 무관한 변경 |
| `docs` | 문서 |
| `test` | 테스트 |
| `perf` | 성능 개선 |
| `ci` | CI 설정 |
| `chore` | 빌드·의존성·기타 |

- `scope`에는 지점이나 기능 이름을 적는다. 예: `lotte`, `jeju`, `payment`. 해당하는 것이 없으면 생략한다.
- 예: `feat(lotte): mark the kiosk's own floor on the floor guide`
- 변경 이유가 제목만으로 드러나지 않으면 본문에 적는다.
- `.env`, 비밀키, 개인정보를 커밋하지 않는다.

### 브랜치

새 작업 브랜치는 `<type>/<작업-내용>` 형식의 소문자 kebab-case로 짓는다. 예: `feat/hyehwa-home`, `fix/camera-timeout` (권장)

### PR

- PR 하나에는 한 가지 목적만 담는다.
- 본문에 변경 내용, 변경 이유, 확인 방법을 적는다. 화면이 바뀌면 스크린샷을 첨부한다.
- 리뷰 의견에는 이유를 함께 적고, 꼭 고쳐야 하는 것과 제안을 구분한다.

## 13. PR 전 확인

```bash
npm run verify   # 타입 검사 + lint + 단위 테스트 + 빌드
```

- [ ] `npm run verify`가 통과한다.
- [ ] 수정한 파일에 Prettier를 적용했다.
- [ ] 새 로직이나 버그 수정에 테스트를 추가했다.
- [ ] 디버깅 코드, 쓰지 않는 코드, 비밀값이 남아 있지 않다.
- [ ] 동작이나 구조가 바뀌었다면 관련 문서를 고쳤다.

## 14. 컨벤션 변경

컨벤션을 바꾸고 싶으면 이 문서를 수정하는 PR을 올리고 팀원의 동의를 받아 반영한다. 자동으로 검사할 수 있는 규칙은 ESLint나 Prettier 설정에도 함께 넣는다.
