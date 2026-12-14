import { useState } from "react";
import { COPY } from "./copy";
import type { SheetSpec } from "./parts/Sheet";

/**
 * 편집 화면 공통 동작.
 * - draft: 고치는 중인 값. saved(저장된 값)와 칸마다 비교해서 고친 것이 있는지 안다.
 * - sheet: 지금 열린 확인 서랍.
 * - guard: 고친 것이 있으면 "버릴까요?"를 먼저 묻고, 없으면 바로 다음 일을 한다.
 */
export function useEditor<T extends object>(saved: T) {
  const [draft, setDraft] = useState<T>(saved);
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const keys = Object.keys(saved) as (keyof T)[];
  const dirty = keys.some((k) => draft[k] !== saved[k]);

  const set = <K extends keyof T>(key: K, value: T[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const close = () => setSheet(null);

  const guard = (next: () => void) => {
    if (!dirty) return next();
    setSheet({
      title: COPY.leave.title,
      body: COPY.leave.body,
      actions: [
        { label: COPY.leave.stay, tone: "main", onPick: close },
        {
          label: COPY.leave.go,
          tone: "danger",
          onPick: () => {
            close();
            setDraft(saved);
            next();
          },
        },
      ],
    });
  };

  return { draft, set, dirty, sheet, setSheet, close, guard };
}
