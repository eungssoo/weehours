import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "weather";

  if (action === "search") {
    const q = (searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) {
        return NextResponse.json({ results: [] });
      }
      const data = (await res.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
          timezone?: string;
        }>;
      };
      const results = (data.results || [])
        .filter((item) => item.timezone)
        .map((item) => {
          const region = item.admin1 && item.admin1 !== item.name ? `, ${item.admin1}` : "";
          const country = item.country ? `, ${item.country}` : "";
          return {
            name: `${item.name}${region}${country}`.replace(/, United Kingdom$/, ", UK"),
            lat: item.latitude,
            lon: item.longitude,
            tz: item.timezone || "UTC",
          };
        });
      return NextResponse.json(
        { results },
        { headers: { "Cache-Control": "public, max-age=3600" } }
      );
    } catch {
      return NextResponse.json({ results: [] });
    }
  }

  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  const tz = searchParams.get("tz") || "auto";

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "INVALID_COORDS" }, { status: 400 });
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code,is_day,wind_speed_10m` +
      `&daily=sunrise,sunset&forecast_days=1&timezone=${encodeURIComponent(tz)}`;
    const res = await fetch(url);
    if (!res.ok) {
      return NextResponse.json({ error: "WEATHER_UPSTREAM_FAILED" }, { status: 502 });
    }
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        is_day?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        sunrise?: string[];
        sunset?: string[];
      };
    };

    const weather = {
      temperature: data.current?.temperature_2m ?? 18,
      weatherCode: data.current?.weather_code ?? 0,
      isDay: (data.current?.is_day ?? 1) === 1,
      windSpeed: data.current?.wind_speed_10m ?? 0,
      sunrise: data.daily?.sunrise?.[0] || "",
      sunset: data.daily?.sunset?.[0] || "",
      fetchedAt: Date.now(),
    };

    return NextResponse.json(
      { weather },
      { headers: { "Cache-Control": "public, max-age=600" } }
    );
  } catch {
    return NextResponse.json({ error: "WEATHER_FETCH_ERROR" }, { status: 502 });
  }
}
