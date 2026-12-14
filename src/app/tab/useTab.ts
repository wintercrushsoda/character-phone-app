import { useProfilePhoto } from "@app/photos";
import { useEffect, useRef, useState } from "react";
import { applyTab, type TabFace } from "./tab";

/** 탭에 보일 폰 정보. 폰 밖이면 null */
export interface TabPhone {
  name: string;
  /** 첫 페어 캐릭터 */
  character: { name: string; photoId: string | null } | null;
  colors: { c1: string };
  /** 지금 안 읽은 답장 수 */
  unread: number;
}

/**
 * 다른 탭을 보는 동안 새로 온 답장 수. 이 탭을 보고 있으면 0.
 * 탭을 떠날 때의 안 읽은 수를 기준으로, 그 뒤에 늘어난 만큼만 센다.
 */
export function useUnseen(unread: number): number {
  const [hidden, setHidden] = useState(() => document.visibilityState === "hidden");
  const base = useRef(unread);
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  // 보고 있는 동안은 기준을 계속 지금 수로 맞춘다
  if (!hidden) base.current = unread;
  else if (unread < base.current) base.current = unread;
  return hidden ? unread - base.current : 0;
}

/** 탭 제목·아이콘을 지금 화면(폰 목록 / 폰 안)에 맞춘다 */
export function useTab(phone: TabPhone | null) {
  const unseen = useUnseen(phone?.unread ?? 0);
  const photo = useProfilePhoto(phone?.character?.photoId);
  const name = phone?.name ?? null;
  const letter = (phone?.character?.name || phone?.name || "").slice(0, 1);
  const c1 = phone?.colors.c1 ?? "";
  useEffect(() => {
    const face: TabFace = !name
      ? { kind: "mark" }
      : photo
        ? { kind: "photo", url: photo }
        : { kind: "letter", letter, bg: c1, fg: "#FFF6F9" };
    void applyTab(name, face, unseen);
  }, [name, photo, letter, c1, unseen]);
}
