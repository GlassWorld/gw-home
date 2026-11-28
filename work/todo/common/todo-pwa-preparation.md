# 프로젝트 PWA 적용 준비

- 기준일: 2026-11-28
- 상태: 우주 유리세계 아이콘·화면 로고·manifest 연결 완료, 타입 검사·분리 production 빌드·로컬 브라우저 검증 통과 / 설치 안내 UI·서비스 워커·실기기 설치·운영 검증 잔여
- 이번 작업: 사용자가 확정한 우주 속 유리 행성 시안으로 파비콘·로그인·헤더 로고·설치 아이콘을 교체하고 head 및 정적 manifest를 연결했다. 설치 안내 위치는 확정했지만 설치 안내 UI와 서비스 워커는 미구현이다.
- 관련 문서: [프로젝트 리뉴얼 계획](todo-project-renewal.md), [인증 흐름](../../../docs/frontend/auth-flow.md)

## Goal

Glass World를 모바일 홈 화면과 데스크톱에서 설치해 실행할 수 있도록 준비한다. 1차 목표는 기존 온라인 업무 기능을 유지하면서 설치, 독립 창 실행, 연결 끊김 안내, 안전한 업데이트를 제공하는 것이다.

## Scope

- 포함: 현재 구성 조사, 도입 방식, manifest·아이콘, 서비스 워커 캐시 정책, 인증 보호, 설치·업데이트 UX, 배포·롤백과 검증 계획.
- 추가 확정 작업: 사용자가 선택한 우주 속 유리 행성 이미지로 파비콘·헤더·로그인 로고·Apple touch·PWA 아이콘을 통일하고, 아이콘 참조용 manifest와 head를 연결한다. 설치 안내 UI·서비스 워커 구현은 별도 후속 작업이다.
- 1차 구현 후보: 설치 가능한 manifest와 아이콘, 공개 정적 자산 캐시, 개인정보 없는 오프라인 안내, 사용자 선택에 따른 업데이트.
- 확정된 설치 안내: 로그인 후 공통 헤더의 사용자 메뉴에 ‘앱 설치’를 제공하고, 모바일 대시보드 상단에 닫을 수 있는 최초 설치 안내를 표시한다.
- 제외: 오프라인 업무 조회·수정, 요청 큐·Background Sync, 푸시 알림, 앱스토어 배포, 인증 저장 방식 변경, DB/API 변경.
- 기존 리뉴얼 계획에서 제외한 오프라인·푸시 기능을 완료 처리하거나 자동으로 승계하지 않는다. 이번 문서는 PWA를 별도 후속 작업으로 준비한다.

## Current State

| 항목 | 저장소에서 확인한 상태 | 준비 사항 |
|---|---|---|
| 프런트 | `gw-home-ui/package.json`의 Nuxt `^3.16.0`, lock의 실제 버전 `3.17.5`, TypeScript, Pinia | PWA 모듈 peer dependency를 대조해 버전 결정 |
| 렌더링 | `nuxt.config.ts`에 SSR 비활성화 설정 없음. Docker는 `.output/server/index.mjs` 실행 | 현재 서버 렌더링 유지, SPA 전환·정적 export 전제 금지 |
| PWA 설정 | Nuxt modules에는 `@pinia/nuxt`만 등록. 정적 `public/manifest.webmanifest`와 head 연결 완료 | PWA 모듈·서비스 워커는 후속 작업. 모듈 도입 시 manifest 중복 생성·링크 금지 |
| 공개 자산 | `favicon.ico`, `public/icons/`를 확정된 우주 유리세계 이미지로 통일 | manifest·Apple touch 메타·화면 로고 연결 완료, 실기기 검증 필요 |
| 모바일 | viewport에 `viewport-fit=cover`, `interactive-widget=resizes-content` 지정 | 독립 창에서 키보드·safe area·스크롤 실기기 확인 |
| 인증 | `use-auth.ts`에서 access/refresh 토큰을 쿠키로 관리하고 Bearer 헤더 사용 | 토큰·사용자 데이터 캐시 금지, 만료·재로그인 흐름 회귀 |
| 라우팅 | `middleware/auth.ts`는 인증 복구 실패 시 `/login` 이동 | 최초 실행 `/login`, 로그인 후 `/dashboard` 규칙 유지 |
| 운영 경로 | `deploy/frontend/conf.d/home.conf`에 HTTPS 및 `/api`, `/files`, 프런트 프록시 정의 | SW·manifest의 응답 경로·MIME·캐시 헤더 검증 |
| 빌드 환경 | Node `>=22.20.0`, npm `>=10.9.3`; Docker는 `node:22-alpine` 사용 | CI와 로컬 버전을 기록하고 `npm ci`로 재현 |
| 런타임 환경 | 프런트 Dockerfile에 `NODE_ENV=development` 지정 | production 변경 필요성과 기존 동작 영향을 후속 구현에서 검토 |

HTTPS 설정 파일의 존재는 운영 인증서·응답이 정상이라는 증거가 아니다. 운영 서버와 실제 기기에는 접속하지 않았다. 백엔드 보안 헤더와 운영 프록시 캐시도 이번 조사에서 검증하지 않았다.

## 적용 방향

### 1. Nuxt 통합

- `@vite-pwa/nuxt`를 우선 후보로 삼는다. 공식 Nuxt 통합 문서가 제공되지만 현재 프로젝트와의 호환성은 설치·빌드로 별도 확인한다. 무조건 최신 버전을 추가하지 않는다. [공식 Nuxt 통합 안내](https://vite-pwa-org.netlify.app/frameworks/nuxt.html)
- `generateSW`를 먼저 검토하고, 아래의 제한적인 navigation fallback을 안전하게 표현하기 어렵다면 `injectManifest`와 작은 사용자 정의 SW를 비교한다. 두 방식을 동시에 등록하지 않는다.
- 서버 렌더링 중 브라우저 API에 접근하지 않도록 등록·설치 이벤트·업데이트 UI를 클라이언트에서 처리한다.
- 개발 서버에서는 SW 등록을 기본 비활성화한다. 운영 빌드 검증용 origin을 분리해 개발 캐시와 혼합하지 않는다.

### 2. Manifest와 아이콘 제안

| 속성 | 제안값 | 확인 사항 |
|---|---|---|
| `id` | `/` | 운영 origin 내 앱 식별자. 출시 이후 임의 변경 금지 |
| `name` / `short_name` | `Glass World` / `Glass World` | 실제 홈 화면에서 이름 잘림 확인 |
| `lang` | `ko` | 한국어 기본 UI |
| `start_url` | `/login` | 기존 인증 복구·guest 처리와 함께 테스트 |
| `scope` | `/` | manifest scope와 SW scope를 각각 검증 |
| `display` | `standalone` | 미지원 환경은 일반 웹으로 이용 |
| `theme_color`, `background_color` | `#050608` | 기존 배경 토큰 기준으로 정적 manifest·theme-color에 적용, 실기기 시작 화면 확인 필요 |
| `icons` | 192×192, 512×512 PNG 및 별도 maskable 아이콘 | 실제 픽셀 크기, 안전 영역, 배경색 검증 |

- `apple-touch-icon`용 180×180 PNG를 별도로 준비한다. favicon 확대만으로 완료 처리하지 않는다.
- manifest·아이콘은 로그인 없이 접근 가능해야 하며 HTML 로그인 화면으로 리다이렉트되면 안 된다.
- 설치 조건과 UI는 브라우저마다 다르다. manifest·HTTPS를 준비하되 서비스 워커가 모든 브라우저에서 설치 자체의 필수 조건이라고 설명하지 않는다. [MDN 설치 가능 조건](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

#### 제작한 아이콘 자산 (2026-11-28)

원본은 `docs/frontend/brand/`에 보관한다. 프런트엔드에는 우주 속 유리 행성 시안에서 만든 `gw-home-ui/public/icons/`의 PNG와 `gw-home-ui/public/favicon.ico`를 배포한다.

| 파일 | 실제 크기 | 사용처 |
|---|---|---|
| `glass-world-master.png` | 1254×1254 | 생성 원본, manifest·precache에는 포함하지 않음 |
| `logo-256.png` | 256×256 | 로그인 화면 96px, 헤더 32px·모바일 28px 표시 |
| `favicon-16.png`, `favicon-32.png`, `favicon-48.png` | 각각 16·32·48px 정사각형 | head의 크기별 PNG 파비콘 |
| `../favicon.ico` | 16·32·48px 3개 프레임 | 기본 파비콘, head URL에 교체 버전 지정 |
| `pwa-192.png` | 192×192 | manifest의 `purpose: any` |
| `pwa-512.png` | 512×512 | manifest의 `purpose: any` |
| `pwa-maskable-512.png` | 512×512 | manifest의 `purpose: maskable` |
| `apple-touch-icon.png` | 180×180 | `apple-touch-icon` 링크 |

- maskable은 고리가 잘리지 않도록 원본을 약 90%로 축소하고 사방 약 5% 여백을 추가했다. 실제 런처의 원형·둥근 사각형 마스크 검증은 후속 작업이다.
- 검증 완료: PNG 크기·불투명 RGB 배경, ICO 3개 프레임 디코딩, maskable·모바일 로그인·헤더 화면 육안 확인.
- 제작 방식: 내장 imagegen으로 확정 시안 생성 후 크기별 PNG·ICO 출력. 정적 manifest와 head에 연결했다. 서비스 워커를 등록하지 않았으며 실기기 설치 테스트는 미실시다.
- 생성 프롬프트: “Use case: logo-brand / stylized-concept. Create a single square premium app icon concept for the Korean name '유리세계' meaning 'Glass World'. A wondrous miniature WORLD MADE OF GLASS floating in deep space. Center a beautifully transparent spherical glass planet with delicate abstract continent-like crystalline forms visible INSIDE it, subtle icy cyan and violet refractions along its thick glass rim, and one elegant thin luminous orbital ring tilted around it. Dark midnight indigo cosmic background with sparse tiny distant stars and a very restrained soft violet nebula, not busy. The planet must unmistakably read as transparent polished glass rather than a solid blue Earth or a metallic ball. Strong simple silhouette readable as a mobile app icon, refined magical atmosphere, high contrast, no excessive lens flares, no complex cityscape. Planet and meaningful orbital ring fit entirely within the central 70% diameter circular region for maskable icon safety, generous dark space around the emblem. Full bleed square opaque background, no rounded outer corners, no frame, no lettering, no words, no watermark, no device mockup. A single icon only, not a grid. Crisp beautifully art-directed dimensional rendering.”

### 3. 캐시와 오프라인 정책

아래 표는 프로젝트에 제안하는 제한 정책이다. 기본 생성 설정만 신뢰하지 않고 빌드된 precache 목록과 실제 Cache Storage를 검사한다.

| 대상 | 제안 정책 | 이유·검증 |
|---|---|---|
| 해시가 포함된 공개 JS/CSS·공개 폰트 | 명시적 허용 목록의 precache | 개인정보 없는 빌드 자산만 저장 |
| 설치 아이콘·오프라인 안내 HTML | 제한적 precache | 안내 HTML은 인증 정보와 외부 자산 없이 렌더링 |
| SSR HTML, Nuxt payload·JSON 데이터 | SW 캐시 및 precache 제외 | 사용자별 내용·직렬화 상태 유출 방지 |
| `/api`, `/api/**` 및 다른 origin의 API | SW 저장 없음, 네트워크로만 전달 | 인증·업무·금고 데이터와 토큰 응답 제외 |
| `/files`, `/files/**`, 첨부·다운로드 URL | SW 저장 없음 | 로그인한 사용자의 파일이 기기에 남는 것 방지 |
| 그 외 URL | 기본적으로 캐시하지 않음 | 광범위한 GET·이미지·동일 origin 규칙 금지 |
| POST·PUT·PATCH·DELETE | 네트워크 요청만, 재전송 큐 없음 | 중복 저장과 오프라인 성공 오인 방지 |

- navigation 요청은 온라인에서 서버 응답을 그대로 사용한다. 연결 실패 시 일반 화면 탐색에만 개인정보 없는 `/offline.html`을 반환한다. API·파일·인증 콜백에는 이 HTML을 반환하지 않는다.
- 로그인 화면이나 대시보드를 SPA app shell처럼 모든 경로의 fallback으로 반환하지 않는다. 401·403·서버 오류를 오프라인 안내로 숨기지 않는다.
- 이미 열린 화면에서는 연결 끊김·저장 실패를 명확히 표시한다. 네트워크 상태 이벤트만으로 성공 여부를 판단하지 않고 실제 요청 결과를 따른다. 재연결 후 재시도는 사용자가 선택한다.
- 첫 방문부터 오프라인이거나 저장 공간 정리로 캐시가 사라진 경우에는 안내 화면도 제공되지 않을 수 있다. 오프라인 전체 앱 사용을 보장하지 않는다.
- SW의 NetworkOnly/미캐시 정책은 HTTP 캐시까지 차단하지 않는다. 인증 응답·SSR 개인화 응답의 `Cache-Control`과 프록시 정책도 확인하고 필요한 보완은 별도 영향 분석에 포함한다.
- 로그아웃·계정 전환 후 다른 사용자의 정보가 나타나지 않는지 확인한다. PWA에 토큰·사용자 데이터를 새로 저장하지 않고, 과거 버전 캐시 정리가 필요하면 앱 전용 접두사로 한정한다.

### 4. 설치와 업데이트 UX

#### 설치 안내 위치와 표시 정책 (확정)

- 로그인 후 공통 헤더의 사용자 메뉴에 ‘앱 설치’를 배치한다. 최초 안내를 닫은 뒤에도 이 메뉴에서 설치 또는 설치 방법 안내에 다시 접근할 수 있게 한다.
- 모바일에서는 로그인 후 `/dashboard` 상단에 작은 설치 안내 배너를 최초 1회 표시한다. 배너에는 ‘앱 설치’와 닫기 동작을 제공하며, 설치 창을 자동으로 띄우지 않는다. 데스크톱에는 이 최초 배너를 표시하지 않는다.
- 최초 노출 여부는 해당 브라우저·origin 기준으로 기록한다. 새로고침·대시보드 재방문·재로그인 시 반복 노출하지 않는다. 계정 정보 없이 안내 노출 여부만 로컬에 저장하며, 브라우저 저장소를 초기화하거나 다른 기기를 사용하면 다시 표시될 수 있다.
- 설치 완료를 확인했거나 독립 창으로 실행 중이면 메뉴와 배너를 숨긴다. 일반 브라우저에서 설치 여부를 확실히 판단할 수 없는 경우는 구현 시 지원 범위에 맞게 처리한다.
- 배너와 사용자 메뉴는 동일한 설치 동작을 사용한다. 설치 프롬프트나 수동 설치 안내를 제공할 수 없는 환경에서는 동작하지 않는 설치 버튼을 표시하지 않는다.

#### 브라우저별 설치 동작과 업데이트

- 설치 이벤트를 지원하는 환경에서는 사용자의 설치 버튼 클릭으로 프롬프트를 연다. 설치 완료·이미 독립 창 실행 상태에서는 중복 안내를 숨긴다.
- iOS/iPadOS Safari는 공유 메뉴를 통한 홈 화면 추가 안내를 제공하고 실기기에서 검증한다. 모든 브라우저에서 동일한 설치 버튼 동작을 가정하지 않는다. [MDN 설치 안내](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing)
- 업데이트는 `registerType: 'prompt'` 후보로 검토한다. 새 버전 안내에 ‘지금 업데이트’와 ‘나중에’를 제공하고, 편집·업로드 중에는 강제 새로고침하지 않는다. [Vite PWA 업데이트 안내](https://vite-pwa-org.netlify.app/guide/prompt-for-update.html)
- 즉시 활성화·다른 탭 제어 정책을 함께 검토한다. 여러 탭과 설치 창에서 기존 JS와 신규 자산이 섞이거나 작성 중 내용이 사라지지 않아야 한다.
- 장시간 열린 앱은 포그라운드 복귀 등에서 업데이트를 확인하는 방식을 검토한다. 업데이트 실패 시 기존 화면을 유지하고 재시도할 수 있게 한다.
- 새 공통 모달을 만들기 전에 `components/common`의 기존 버튼·모달·안내 컴포넌트를 확인한다.

## Action Items

### 1단계: 적용 조건 확정

- [ ] 실제 Nuxt lock 버전, Node/npm, PWA 모듈·Workbox 호환 버전과 선택 근거 기록.
- [ ] 대상 브라우저·최소 OS, 앱 이름·아이콘 원본·색상, 테스트용 HTTPS origin 확정.
- [ ] 인증 콜백과 파일 경로를 정리해 캐시·fallback 제외 목록 확정.
- [ ] 아래 파일 목록으로 영향 검토 작성. 인증·배포 정책을 변경하는 실제 구현은 `.ai/index/routing.md`의 HEAVY 절차로 검토·계획을 정리한 뒤 진행.

### 2단계: 설치 기반과 제한적 SW 구현

- [x] 설치용 아이콘 원본·192px·512px·maskable 512px·Apple touch 180px 제작 및 파일 크기 확인.
- [x] 확정된 우주 유리세계 시안으로 전체 아이콘 교체, PNG·ICO 파비콘·로그인 및 헤더 로고·정적 manifest·head 연결.
- [ ] 호환 모듈을 선정한 뒤 의존성 및 lock 파일을 갱신하고 기존 manifest와 중복 없이 서비스 워커를 등록한다.
- [ ] 캐시 허용 목록과 오프라인 안내 구현, 생성된 SW와 precache 목록 검토.
- [ ] 설치·업데이트·연결 실패 안내를 기존 UI로 구성.
- [ ] 로그인 후 사용자 메뉴에 ‘앱 설치’ 추가, 모바일 대시보드 상단에 최초 1회 배너와 닫기 동작 구현.
- [ ] 안내 노출 여부 저장·재방문 시 미노출·메뉴 재접근·설치 완료 및 독립 창 실행 시 숨김 검증.
- [ ] production 빌드에서 인증·OTP·Google 로그인·로그아웃 회귀 확인.

### 3단계: 배포와 운영 준비

- [ ] `/sw.js` 또는 확정한 SW URL을 root scope로 제공하고 올바른 JavaScript MIME·재검증 가능한 캐시 헤더 설정. 해시 없는 SW 파일에 장기 immutable 금지.
- [ ] manifest는 올바른 MIME으로 제공하고 변경을 재검증할 수 있게 구성. 해시 자산과 서로 다른 캐시 정책 적용.
- [ ] API·파일 프록시와 HTTPS 리다이렉트 유지, manifest·SW·아이콘 응답이 프런트 HTML로 대체되지 않는지 확인.
- [ ] 개발 서버와 출력 경로를 공유하지 않는 깨끗한 production 빌드로 검증. 기존 리뉴얼 기록의 개발용 manifest 혼입 문제 재발 확인.
- [ ] 이전 버전 자산 보존 기간과 신규/기존 클라이언트의 API 호환성을 정하고 구버전 탭의 동적 chunk 로딩 확인.
- [ ] 스테이징에서 A 버전 설치 → B 버전 배포 → 업데이트 보류/수락 → 롤백을 실제로 재현한 뒤 운영 반영.

### 예상 변경 파일

| 파일·영역 | 후속 변경 후보 |
|---|---|
| `gw-home-ui/package.json`, `package-lock.json` | 호환 PWA 모듈 추가 |
| `gw-home-ui/nuxt.config.ts` | 모듈, manifest, 캐시 정책, 메타 설정 |
| `gw-home-ui/public/icons/`, `public/favicon.ico`, `public/manifest.webmanifest` | 확정 아이콘·파비콘·정적 manifest 제작 및 연결 완료 |
| `gw-home-ui/public/offline.html` | 정적 오프라인 안내 신규 생성 필요 |
| `gw-home-ui/app.vue` 또는 기존 공통 레이아웃 | manifest 연결·전역 PWA 안내 배치, 실제 통합 위치는 구현 전 확인 |
| 기존 공통 헤더의 사용자 메뉴 및 모바일 대시보드 관련 파일 | ‘앱 설치’ 메뉴·최초 안내 배너 배치. 실제 파일 경로는 구현 전 확인 |
| `gw-home-ui/composables/use-pwa.ts`, 관련 컴포넌트 | 필요 시 설치·업데이트 상태 관리. 자동 등록과 수동 등록 중복 금지 |
| `deploy/frontend/conf.d/home.conf` | SW·manifest·정적 자산 응답 헤더 |
| `deploy/frontend/Dockerfile` | 런타임 환경 검토 후 필요한 수정 |

백엔드·DB 변경은 기본 계획에 없다. 응답 보안 헤더 등 추가 변경이 필요하면 해당 파일과 영향 범위를 검토 문서에 먼저 기록한다.

### 롤백 절차

1. 배포별 이미지 식별자와 자산 버전을 기록하고 이전 이미지로 복구할 수 있게 한다.
2. 서버 이미지만 되돌려도 설치된 SW와 캐시는 남는다. SW URL을 삭제하거나 404로 만드는 것만으로 복구를 완료 처리하지 않는다.
3. 같은 SW URL·scope에서 제공할 복구용 워커를 준비한다. 문제 캐시와 등록을 정리할 때는 이 앱의 리소스만 대상으로 하고, 사용자에게 재시작을 안내한다.
4. 업데이트를 받지 못한 오프라인 기기는 다음 연결 때 복구될 수 있으므로 기존/신규 설치, 다중 탭, 장기 미접속 기기로 복구를 검증한다.

## Done Criteria

준비 문서 완료 기준은 현재 상태·제안·미검증 사항의 구분과 실행·검증·복구 계획 작성이다. 아래 표는 **전체 PWA 구현의 완료 기준**이다. 아이콘 적용 단계에서 수행한 검증은 다음과 같으며, 설치·서비스 워커 검증 완료를 의미하지 않는다.

- `npm run typecheck` 통과. 기존 분리 빌드 스크립트로 production 빌드·서버 기동 통과. 직접 스크립트 실행 시 로컬 `vue-tsc` PATH 누락으로 첫 시도가 실패했으며 `node_modules/.bin`을 PATH에 추가해 재실행했다.
- 로컬 fixture API와 Chromium으로 360·390·768·1440px 로그인·인증 헤더의 이미지 로딩, 가로 넘침 없음, 헤더 버튼 겹침 없음, 런타임 오류 없음 확인.
- 정적 manifest JSON과 참조 아이콘 HTTP 응답·PNG MIME, manifest·Apple touch head 링크 확인. 실제 운영 계정/API는 사용하지 않았다.
- 기존 Browserslist 데이터·Node 패키지 deprecation 경고는 남아 있다. 실기기 설치·운영 배포·오프라인 검증은 미실시.

| 검증 영역 | 시나리오와 통과 기준 |
|---|---|
| 빌드 | `gw-home-ui`에서 `npm ci`, `npm run typecheck`, `npm run build` 성공 및 production 서버 기동 |
| 설치 | Android Chrome, iOS/iPadOS Safari, Windows Chrome/Edge에서 설치·아이콘·이름·독립 창 실행 확인, OS/브라우저 버전 기록 |
| 설치 안내 | 로그인 후 사용자 메뉴에서 설치 접근, 모바일 대시보드 최초 배너와 닫기 확인. 새로고침·재방문·재로그인 시 배너 미노출, 닫은 뒤 메뉴 재접근 가능. 데스크톱 배너 미노출, 설치 완료 확인·독립 창 실행 시 메뉴와 배너 숨김 |
| 일반 웹 | 설치를 지원하지 않거나 설치하지 않은 환경에서 기존 웹 기능 유지 |
| 인증 | 미인증 실행→로그인→대시보드, 만료·갱신 실패, OTP, Google 인증 복귀, 로그아웃·계정 전환 정상 |
| 오프라인 | 온라인 방문 후 연결 해제 시 공개 안내 표시, API 쓰기 성공 오인·자동 재전송 없음, 재연결 후 정상 복구 |
| 데이터 보호 | API·파일·SSR HTML·사용자 payload·토큰이 Cache Storage에 없음. 로그아웃 후 뒤로가기·재실행·다른 계정 로그인에서 이전 정보 노출 없음 |
| 업데이트 | A→B 업데이트 보류 중 편집 유지, 수락 후 새 버전 실행, 다중 탭·동적 chunk 로딩 정상 |
| 모바일 | 키보드, safe area, 화면 회전, 모달 스크롤, 파일 선택·다운로드, 외부 링크 복귀 확인 |
| 배포 | HTTPS, SW scope, MIME, 캐시 헤더, API·파일 프록시 정상 및 복구용 워커 롤백 검증 |

브라우저 개발자 도구의 Manifest·Service Workers·Cache Storage·Network 결과와 실기기 결과를 기록한다. 자동 진단 점수만으로 설치·인증·업데이트 완료를 판단하지 않는다.
