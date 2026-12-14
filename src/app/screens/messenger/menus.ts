import type { IconName } from "@app/ui";

/**
 * 메뉴 항목 목록. 항목을 더하거나 빼려면 배열에서 한 줄만 고친다.
 * 무엇을 하는지(run)는 화면이 넘겨 주는 동작 이름(Do)으로 연결한다.
 */
interface MenuItem<Ctx, Do extends string> {
  id: Do;
  label: string;
  icon: IconName;
  danger?: boolean;
  /** 이 항목을 보여 줄지 */
  when?: (ctx: Ctx) => boolean;
}

/** 말풍선을 길게 눌렀을 때 (C-08, C-09) */
export type MessageDo = "regenerate" | "copy" | "delete";
export interface MessageCtx {
  isPhoto: boolean;
  /** 캐릭터의 마지막 답장이고 지금 답장을 받는 중이 아님 */
  canRegenerate: boolean;
}
export const MESSAGE_MENU: MenuItem<MessageCtx, MessageDo>[] = [
  { id: "regenerate", label: "답장 다시 받기", icon: "refresh", when: (c) => c.canRegenerate },
  { id: "copy", label: "복사", icon: "copy", when: (c) => !c.isPhoto },
  { id: "delete", label: "지우기", icon: "trash", danger: true },
];

/** 대화방 목록의 ··· (C-02, C-11, C-12). 시안 F3·F5·F6 */
export type RoomDo = "rename" | "export" | "clear" | "delete";
export interface RoomCtx {
  /** 이 페어의 대화방이 하나뿐이면 지우기를 막는다 (비우기는 된다) */
  only: boolean;
}
export const ROOM_MENU: (MenuItem<RoomCtx, RoomDo> & { off?: (c: RoomCtx) => boolean })[] = [
  { id: "rename", label: "이름 바꾸기", icon: "edit" },
  { id: "export", label: "내보내기", icon: "export" },
  { id: "clear", label: "비우기", icon: "clear" },
  { id: "delete", label: "지우기", icon: "trash", danger: true, off: (c) => c.only },
];

export function visibleItems<Ctx, Do extends string>(items: MenuItem<Ctx, Do>[], ctx: Ctx) {
  return items.filter((i) => !i.when || i.when(ctx));
}
