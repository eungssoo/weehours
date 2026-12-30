import { NextRequest } from "next/server";
import { POST as cronReminderPost } from "../src/app/api/cron/daily-reminder/route";
import { GET as pushGet, POST as pushPost } from "../src/app/api/push/route";
import { GET as spaceGet, POST as spacePost } from "../src/app/api/space/route";
import { GET as weatherGet } from "../src/app/api/weather/route";
import {
  runWithCloudflareEnv,
  type WeeHoursCloudflareEnv,
} from "../src/lib/cloudflareEnv";

export default {
  async fetch(request: Request, env: WeeHoursCloudflareEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/space") {
      return runWithCloudflareEnv(env, async () => {
        const nextReq = new NextRequest(request);
        if (request.method === "GET") return spaceGet(nextReq);
        if (request.method === "POST") return spacePost(nextReq);
        return new Response("Method Not Allowed", { status: 405 });
      });
    }

    if (url.pathname === "/api/weather") {
      return runWithCloudflareEnv(env, async () => {
        const nextReq = new NextRequest(request);
        if (request.method === "GET") return weatherGet(nextReq);
        return new Response("Method Not Allowed", { status: 405 });
      });
    }

    if (url.pathname === "/api/push") {
      return runWithCloudflareEnv(env, async () => {
        const nextReq = new NextRequest(request);
        if (request.method === "GET") return pushGet();
        if (request.method === "POST") return pushPost(nextReq);
        return new Response("Method Not Allowed", { status: 405 });
      });
    }

    if (url.pathname === "/api/cron/daily-reminder") {
      return runWithCloudflareEnv(env, async () => {
        const nextReq = new NextRequest(request);
        if (request.method === "POST") return cronReminderPost(nextReq);
        return new Response("Method Not Allowed", { status: 405 });
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
