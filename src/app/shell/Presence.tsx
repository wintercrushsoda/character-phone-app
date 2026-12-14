import type { ReactNode } from "react";
import { usePresence } from "./usePresence";

/**
 * 닫히는 아래 창·화면을 움직임이 끝날 때까지 남겨 두는 틀.
 * 안쪽의 .mo-sheet · .mo-scrim · .mo-push 는 닫히는 동안 나가는 움직임을 한다.
 *
 * 쓰는 법: <Presence value={sheet}>{(s) => <MySheet spec={s} />}</Presence>
 */
export function Presence<T>({
  value,
  ms = 260,
  children,
}: {
  value: T | null | undefined | false;
  /** 닫히는 데 걸리는 시간. 아래 창 260, 앞뒤 이동 340 */
  ms?: number;
  children: (value: T) => ReactNode;
}) {
  const [shown, leaving] = usePresence(value === false ? null : value, ms);
  if (shown == null) return null;
  return (
    <div className="mo-group" data-leaving={leaving || undefined} inert={leaving}>
      {children(shown)}
    </div>
  );
}
