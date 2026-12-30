# WeeHours — Project Rules & Invariants

## Product Brief
- **App Name**: WeeHours
- **One-line Purpose**: 10시간 떨어진 두 사람의 하늘·기분·아침 미션·목소리·버킷리스트를 하루 한 번씩 이어주는 커플 전용 PWA
- **Default Cities**: Kangaroo Point, Brisbane (`Australia/Brisbane`, `-27.4793, 153.0357`) & Motherwell, Scotland (`Europe/London`, `55.7897, -3.9912`) — both editable per partner via Open-Meteo city search.
- **Tech Stack**: Next.js 16 (App Router SPA + API Routes), React 19, TypeScript, Tailwind CSS v4, Cloudflare Pages + Custom Worker + Cloudflare D1, Open-Meteo (keyless weather/geocoding), Gemini API (daily non-repeating bilingual question generation with curated fallback).

## Core Invariants (Must Preserve)
1. **No Reunion D-Day Counter**: Never add a "next meet-up D-Day" or countdown timer anywhere in the Bucket tab or Sky tab (explicitly excluded by user).
2. **Once-a-Day One-Tap Signal**: Each partner can send at most **one** signal per local calendar day (`YYYY-MM-DD` in their configured timezone). Server must enforce this per `(space_code, sender_role, local_date)`.
3. **Simultaneous Q&A Reveal**: Partner's answer to Today's Question must never be exposed in API responses until both `me` and `partner` have submitted answers for that `date_key`.
4. **Non-Repeating Bilingual Daily Questions**: AI question generation passes prior asked question summaries for the space to avoid duplicates, always produces both Korean and English (`question_ko`, `question_en`), and seamlessly falls back to the 120+ curated bilingual question pool when `GEMINI_API_KEY` is absent or rate-limited (never show "API missing / fallback mode" text in UI).
5. **Bilingual UI (KO / EN)**: Every user-facing label supports Korean and English independently per device without jargon or decorative emoji spam.
6. **Zero-Cost Media Compression**: Mission photos are compressed client-side (WebP/JPEG, <= 120KB) and voice drops are capped at 10 seconds (<= 160KB base64) so Cloudflare D1 free tier (5GB) sustains years of use at $0/month.
7. **PWA & Mobile Ergonomics**: Maintain `100dvh`, safe-area insets, `16px` input font-size, sequential back-stack (`backStack.ts`), SWR instant cache-first rendering, Optimistic UI with Undo toast on deletions, and 4 UI states (normal/empty/loading/error).

## Verification Commands
```bash
npx tsc --noEmit && npm run build && node scripts/prepare-cloudflare.mjs
```
