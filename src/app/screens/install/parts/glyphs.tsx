/** 설치 안내에만 쓰는 작은 선 그림 (시안 E0·E3·E6). 다른 화면에서 쓰게 되면 ui/icons로 옮긴다 */

import type { ReactNode } from "react";

/** 선 그림 틀: 24칸 그림, 글자색을 따른다 */
function Glyph({ size, width, children }: { size: number; width: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Safari 공유 단추 (네모에 위 화살표) */
export function ShareGlyph({ size = 18 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </Glyph>
  );
}

/** 홈 화면에 추가 (네모 셋 + 더하기) */
export function AddHomeGlyph({ size = 22 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
      <path d="M16.75 14v6M13.75 17h6" />
    </Glyph>
  );
}

/** 네모 안 더하기 (E6 아이폰 2단계) */
export function PlusSquareGlyph({ size = 20 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </Glyph>
  );
}

/** 폰 관리 앱 "내 폰" 아이콘 (폰 두 대) */
export function ManagerGlyph({ size = 30 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.7}>
      <rect x="8" y="3" width="10" height="16" rx="2.5" />
      <path d="M5.5 6.5v11a3 3 0 0 0 3 3h7" />
    </Glyph>
  );
}

/** 폰 관리 (네모 넷) */
export function GridGlyph({ size = 24 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.7}>
      <rect x="4" y="4" width="6" height="6" rx="1.5" />
      <rect x="14" y="4" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" />
    </Glyph>
  );
}

/** 아래 화살표 (설치) */
export function DownloadGlyph({ size = 20 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <path d="M12 4v11" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 20h14" />
    </Glyph>
  );
}

/** 종 (알림) */
export function BellGlyph({ size = 22 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </Glyph>
  );
}

/** 체크 (완료) */
export function CheckGlyph({ size = 18 }: { size?: number }) {
  return (
    <Glyph size={size} width={2.2}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Glyph>
  );
}

/** 복사 */
export function CopyGlyph({ size = 16 }: { size?: number }) {
  return (
    <Glyph size={size} width={1.8}>
      <rect x="8" y="8" width="12" height="12" rx="2.5" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </Glyph>
  );
}
