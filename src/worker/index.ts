import { handleApi } from "@worker/routes";
import type { Env } from "./env";

/** 저장소 클래스는 시작 파일에서 내보내야 Cloudflare가 찾는다 */
export { AccountObject, PhotoObject } from "@worker/objects";

/** 주소별로 나눠 보낸다. `/api/*`만 여기서 처리하고, 나머지는 화면 파일로 넘긴다. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
