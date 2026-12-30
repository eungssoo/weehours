# WeeHours — Handoff & Deployment Guide

WeeHours는 10시간 시차가 나는 두 사람의 하늘·기상/취침 리듬·아침 미션·10초 보이스·만나서 할 버킷리스트를 하루 한 번씩 이어주는 커플 전용 한/영 PWA입니다.
- **프로덕션 주소**: `https://weehours-app.pages.dev`
- **GitHub 저장소**: `https://github.com/eungssoo/weehours`
- **Cloudflare D1**: `weehours-db` (`1339a885-e2ef-4180-867d-022dc347cf63`, 바인딩 `WEEHOURS_DB`)

## 1. 기술 스택
- **Frontend**: Next.js 16 (App Router SPA), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend / Hosting**: Cloudflare Pages + Custom Worker (`cloudflare/worker.ts`) + Cloudflare D1 (`WEEHOURS_DB`)
- **Web Push**: Pure WebCrypto RFC 8291 (`aes128gcm`) + VAPID ES256 (`src/lib/webPushServer.ts`, `src/app/api/push/route.ts`, `public/sw.js` `weehours-v4`)
- **Weather & City Search**: Open-Meteo Forecast & Geocoding API (API 키 불필요, 무료)
- **Daily Non-Repeating AI Question**: Gemini API (`GEMINI_API_KEY`, 무료 티어) + 120개 한/영 큐레이션 질문 폴백

## 2. 디렉토리 맵
- `src/app/page.tsx`: 메인 앱 셸, 3탭(하늘/오늘/버킷), 방향성 스프링 전환, 하단 슬라이딩 인디케이터, 3초 실시간 동기화(`?ping=1`), SWR 캐시, Optimistic UI, Undo 토스트, `data-app-idle` GPU 절전
- `src/components/DualSkyCard.tsx`: 두 도시 실시간 하늘색/날씨/시각 + 각자 기상·취침 시간 기반 함께 깨어있는 시간 계산
- `src/components/SkyTab.tsx`: 듀얼 스카이 + 하루 1회 시그널(실제 Web Push 알림 토글 & 차임) + 10초 보이스 녹음기(아카이브 바로가기)
- `src/components/TodayTab.tsx`: AI 오늘의 1질문(프로필당 1일 1회 변경·상대 답변 후 잠금·당일 스티커 부착) + 양방향 사진 첨부 아침 미션 + 통합 아카이브(폴라로이드 | 보이스 드롭)
- `src/components/BucketTab.tsx`: 만나서 할 버킷리스트(좌/우 축 잠금 스와이프 완료·삭제 + Undo, D-Day 없음)
- `src/components/PermissionsModal.tsx`: 최초 진입 시 알림·마이크 권한 일괄 요청 화면
- `src/components/SettingsModal.tsx`: 스와이프 닫기 바텀시트, 이름/평균 기상·취침 시간/도시 검색, 한/영 전환, 알림 토글(프로필 전환 제거)
- `src/components/SpaceGate.tsx`: 실시간 Show-Don't-Tell 듀얼 스카이 프리뷰 + 공간 생성(기상/취침 입력 포함) / 초대 코드 입장
- `src/lib/webPushServer.ts`, `src/lib/pushClient.ts`, `src/app/api/push/route.ts`: D1 기반 RFC 8291 Web Push 구독 및 시그널 푸시 발송
- `migrations/0001_init.sql`, `migrations/0002_schedule_mood_push.sql`, `migrations/0003_question_refresh_limit.sql`: Cloudflare D1 마이그레이션

## 3. 빌드 검증 및 배포
```bash
npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
npx wrangler d1 migrations apply weehours-db --remote -y
npx wrangler deploy --config wrangler.worker-build.jsonc --dry-run --outdir .cloudflare-worker-dist
rm -rf .cloudflare-assets/_worker.js && mkdir -p .cloudflare-assets/_worker.js
cp .cloudflare-worker-dist/worker.js .cloudflare-assets/_worker.js/index.js
npx wrangler pages deploy .cloudflare-assets --project-name weehours-app --branch main
```

## 4. Cloudflare Pages 환경변수
- `VAPID_PUBLIC_KEY` (설정 완료), `VAPID_PRIVATE_KEY` (암호화 시크릿 설정 완료) — 하루 1회 시그널 Web Push 발송용
- `GEMINI_API_KEY` (선택) — 무료 Gemini API 키를 넣으면 매일 AI가 중복 없는 한/영 질문을 생성(미설정 시 120개 내장 풀 자동 사용)
