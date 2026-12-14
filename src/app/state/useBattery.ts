import { useEffect, useState } from "react";

interface BatteryLike extends EventTarget {
  level: number;
}

/**
 * 이 기기의 배터리 % (0~100). 브라우저가 알려 주지 않으면(아이폰 Safari 등) null.
 * 잠금화면 배터리 위젯에 쓴다.
 */
export function useBattery(): number | null {
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    if (!nav.getBattery) return;
    let battery: BatteryLike | null = null;
    const update = () => battery && setLevel(Math.round(battery.level * 100));
    nav
      .getBattery()
      .then((b) => {
        battery = b;
        update();
        b.addEventListener("levelchange", update);
      })
      .catch(() => {});
    return () => battery?.removeEventListener("levelchange", update);
  }, []);
  return level;
}
