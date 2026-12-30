import type { BucketCategory, CityConfig } from "@/types/weehours";

export const DEFAULT_CITY_A: CityConfig = {
  name: "Kangaroo Point, Brisbane",
  lat: -27.4793,
  lon: 153.0357,
  tz: "Australia/Brisbane",
};

export const DEFAULT_CITY_B: CityConfig = {
  name: "Motherwell, Scotland",
  lat: 55.7897,
  lon: -3.9912,
  tz: "Europe/London",
};

export const QUICK_CITY_PRESETS: CityConfig[] = [
  DEFAULT_CITY_A,
  DEFAULT_CITY_B,
  { name: "Edinburgh, Scotland", lat: 55.9533, lon: -3.1883, tz: "Europe/London" },
  { name: "Glasgow, Scotland", lat: 55.8642, lon: -4.2518, tz: "Europe/London" },
  { name: "Brisbane CBD, Australia", lat: -27.4698, lon: 153.0251, tz: "Australia/Brisbane" },
  { name: "Sydney, Australia", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" },
  { name: "Seoul, South Korea", lat: 37.5665, lon: 126.978, tz: "Asia/Seoul" },
  { name: "London, UK", lat: 51.5072, lon: -0.1276, tz: "Europe/London" },
];

export const MISSION_IDEAS: Array<{ ko: string; en: string }> = [
  { ko: "지금 창밖 하늘 사진 한 장 찍어 보내기", en: "Snap a photo of the sky outside right now" },
  { ko: "오늘 마신 첫 커피나 차 컵 인증하기", en: "Show me your first cup of coffee or tea today" },
  { ko: "지금 반경 3미터 안에서 제일 귀여운 물건 찍기", en: "Photo the cutest thing within 3 meters of you" },
  { ko: "오늘 신발이랑 발끝 사진 한 컷", en: "Send a shoes-on-the-ground shot today" },
  { ko: "지금 입고 있는 옷 소매나 포인트 컬러 찍기", en: "Snap your outfit colour or sleeve detail today" },
  { ko: "오늘 먹은 것 중 제일 맛있었던 한 입 찍기", en: "Capture the best bite you had today" },
  { ko: "길 가다 마주친 초록색 식물이나 나무 찍기", en: "Find something green outside and snap it" },
  { ko: "거울 앞에서 잠 덜 깬 아침 브이 한 컷", en: "Sleepy morning mirror peace sign" },
  { ko: "지금 책상이나 테이블 위 풍경 그대로 찍기", en: "Unfiltered photo of your desk right now" },
  { ko: "오늘 날씨를 한 장의 사진으로 표현하기", en: "Sum up today's weather in one photo" },
  { ko: "근처에서 본 귀여운 강아지나 새 포착하기", en: "Spot a cute dog, cat, or bird and snap it" },
  { ko: "오늘 제일 먼저 들은 노래 화면 캡처나 메모", en: "Capture the vibe of the first song you played today" },
  { ko: "손에 하트나 작은 낙서 그려서 찍기", en: "Draw a tiny doodle on paper or hand and snap it" },
  { ko: "노을이나 가로등 불빛 하나 담아오기", en: "Catch a streetlight glow or sunset light" },
  { ko: "오늘 산 간식이나 음료 인증샷", en: "Show me a snack or drink you grabbed today" },
  { ko: "가장 아끼는 머그컵이나 텀블러 찍기", en: "Photo your favourite mug or bottle today" },
  { ko: "지금 읽고 있거나 보고 있는 화면 한 컷", en: "Snap what you're reading or watching today" },
  { ko: "창문에 비친 빛이나 빗방울 찍어보기", en: "Capture sunlight or raindrops on a window" },
  { ko: "동네에서 제일 좋아하는 길목 한 장", en: "Show me a street corner you like nearby" },
  { ko: "오늘 기분을 닮은 색깔 아무거나 찾아 찍기", en: "Find an object matching your mood colour" },
  { ko: "점심이나 저녁 메뉴 스포일러 컷", en: "Send a teaser shot of your meal today" },
  { ko: "지금 양말 패턴 공개하기", en: "Reveal your socks of the day" },
  { ko: "하늘에 뜬 구름 모양 하나 찍어 보내기", en: "Snap an interesting cloud shape today" },
  { ko: "오늘 하루 중 가장 평화로웠던 순간 포착", en: "Capture your calmest moment today" },
  { ko: "내 이름이나 이니셜을 어딘가에 적어서 찍기", en: "Write my initial somewhere and take a photo" },
  { ko: "가방 속 필수템 3개 꺼내서 찍기", en: "Show 3 essentials in your bag or pocket today" },
  { ko: "지금 주변에서 제일 웃기게 생긴 물건 찾기", en: "Find the funniest-looking object near you" },
  { ko: "따뜻한 조명 아래 아늑한 한 컷", en: "Send a cozy warm-light photo from tonight" },
];

export const STARTER_BUCKET_ITEMS: Array<{
  title: string;
  category: BucketCategory;
  note: string;
}> = [
  {
    title: "Sunset walk along Kangaroo Point Cliffs",
    category: "places",
    note: "Brisbane river view at golden hour",
  },
  {
    title: "Proper Scottish fish & chips + Irn-Bru",
    category: "food",
    note: "Motherwell / Glasgow local spot",
  },
  {
    title: "Late-night grocery run & cook dinner together",
    category: "cozy",
    note: "No 10-hour time gap needed",
  },
  {
    title: "Road trip into the Scottish Highlands",
    category: "adventure",
    note: "Playlist ready, rain jackets packed",
  },
];
