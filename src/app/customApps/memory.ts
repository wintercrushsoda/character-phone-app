import { useCallback, useState } from "react";

/**
 * 내 앱이 값을 기억하는 곳. 앱을 닫거나 새로고침해도 남는다.
 * 폰마다·앱마다 따로 기억한다. 이 기기(브라우저)에만 남고 다른 기기와 맞춰지지는 않는다.
 *
 * 쓰는 법: const [count, setCount] = useAppMemory(phone.id, "water", "cups", 0);
 */
export function useAppMemory<T>(
  phoneId: string,
  appId: string,
  key: string,
  initial: T,
): [T, (next: T) => void] {
  const storeKey = `custom-app:${appId}:${phoneId}:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storeKey);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  const save = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(storeKey, JSON.stringify(next));
      } catch {
        // 저장 칸이 꽉 찼거나 막혀 있으면 이번에만 기억한다
      }
    },
    [storeKey],
  );
  return [value, save];
}
