import type { Page } from "@playwright/test";
import { createSampleData } from "../../src/core/sample/sample";

/**
 * 처음 설치하면 예시 폰이 하나뿐이라(결정 0023), 여러 폰이 필요한 시험은
 * 시작 전에 이 브라우저에 시험용 이름(서하·도윤·리아)으로 예시 폰 세 개를 넣어 둔다. 앱 자체에는 이 이름들이 없다.
 * 이미 데이터가 있으면(새로고침) 건드리지 않는다. 칸 이름은 src/app/backend/local/store.ts와 같다.
 */
export async function seedThreePhones(page: Page) {
  let n = 0;
  const data = createSampleData(Date.now(), () => `s${++n}`, ["서하", "도윤", "리아"]);
  await page.addInitScript((d) => {
    if (localStorage.getItem("cp:common:version") !== null) return;
    const w = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
    w("cp:common:characters", d.characters);
    w("cp:common:personas", d.personas);
    w("cp:common:pairs", d.pairs);
    w("cp:common:phones", d.phones);
    for (const pair of d.pairs) {
      const rooms = d.rooms.filter((r) => r.pairId === pair.id);
      const ids = new Set(rooms.map((r) => r.id));
      w(`cp:pair:${pair.id}:rooms`, rooms);
      w(
        `cp:pair:${pair.id}:messages`,
        d.messages.filter((m) => ids.has(m.roomId)),
      );
    }
    w("cp:common:version", 1);
  }, data);
}
