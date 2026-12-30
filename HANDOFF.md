# WeeHours — Handoff & Deployment Guide

WeeHours는 10시간 시차가 나는 두 사람의 하늘·기분·아침 미션·10초 보이스·만나서 할 버킷리스트를 하루 한 번씩 이어주는 커플 전용 한/영 PWA입니다.
- **프로덕션 주소**: `https://weehours-app.pages.dev`
- **GitHub 저장소**: `https://github.com/eungssoo/weehours`
- **Cloudflare D1**: `weehours-db` (`1339a885-e2ef-4180-867d-022dc347cf63`, 바인딩 `WEEHOURS_DB`)

## 1. 기술 스택
- **Frontend**: Next.js 16 (App Router SPA), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend / Hosting**: Cloudflare Pages + Custom Worker (`cloudflare/worker.ts`) + Cloudflare D1 (`WEEHOURS_DB`)
- **Weather & City Search**: Open-Meteo Forecast & Geocoding API (API 키 불필요, 무료)
- **Daily Non-Repeating AI Question**: Gemini API (`GEMINI_API_KEY`, 무료 티어) + 120개 한/영 큐레이션 질문 폴백

## 2. 디렉토리 맵
- `src/app/page.tsx`: 메인 앱 셸, 3탭(하늘/오늘/버킷), SWR 캐시, Optimistic UI, Undo 토스트, 순차 뒤로가기(`backStack.ts`), URL 딥링크
- `src/components/DualSkyCard.tsx`: 두 도시 실시간 하늘색/날씨/시각 + 함께 깨어있는 시간 + 기분 스티커 히어로
- `src/components/SkyTab.tsx`: 듀얼 스카이 + 10종 커스텀 SVG 기분 스티커 + 1일 1회 원탭 시그널 + 10초 보이스 드롭
- `src/components/TodayTab.tsx`: AI 오늘의 1질문(둘 다 답해야 동시 공개) + 매일 아침 미션 + 폴라로이드 아카이브
- `src/components/BucketTab.tsx`: 만나서 할 버킷리스트(카테고리 필터·완료 체크·Undo 삭제, D-Day 없음)
- `src/components/SettingsModal.tsx`: 프로필/이름/전 세계 도시 검색 설정(기본: Kangaroo Point, Brisbane & Motherwell, Scotland), 한/영 전환, 초대 링크 복사
- `src/components/SpaceGate.tsx`: 커플 공간 생성 / 초대 코드 입장 화면
- `src/app/api/space/route.ts`, `src/lib/spaceStore.ts`: D1 + 로컬 파일(`.weehours-local-db.json`) 통합 CRUD
- `src/app/api/weather/route.ts`: Open-Meteo 날씨·도시 검색 프록시
- `src/lib/aiQuestion.ts`: Gemini API 중복 방지 한/영 질문 생성기
- `cloudflare/worker.ts`: Cloudflare Pages용 커스텀 워커 엔트리
- `migrations/0001_init.sql`: Cloudflare D1 스키마

## 3. 로컬 실행 및 빌드 검증
```bash
npm install
npm run dev
# 빌드 검증
npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
```

## 4. Cloudflare Pages + D1 배포 방법
1. D1 데이터베이스 생성 및 스키마 적용:
   ```bash
   npx wrangler d1 create weehours-db
   # 발급된 database_id를 wrangler.jsonc 및 wrangler.worker-build.jsonc에 반영
   npx wrangler d1 migrations apply weehours-db --remote
   ```
2. Cloudflare Pages 환경변수 설정 (선택):
   - `GEMINI_API_KEY`: 무료 Gemini API 키를 설정하면 매일 AI가 중복 없는 한/영 질문을 생성합니다. (미설정 시 120개 내장 한/영 풀로 자동 동작)
3. 빌드 및 배포:
   ```bash
   npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
   npx wrangler deploy --config wrangler.worker-build.jsonc --dry-run --outdir .cloudflare-worker-dist
   rm -rf .cloudflare-assets/_worker.js && mkdir -p .cloudflare-assets/_worker.js
   cp .cloudflare-worker-dist/worker.js .cloudflare-assets/_worker.js/index.js
   npx wrangler pages deploy .cloudflare-assets --project-name weehours-app --branch main
   ```
