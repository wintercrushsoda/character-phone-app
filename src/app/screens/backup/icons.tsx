/** 백업 화면에만 쓰는 작은 그림 (시안 B1과 같은 선 굵기). 공용 아이콘에 없는 것만 둔다 */

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** 받기 (불러오기) */
export const ImportIcon = ({ size = 20 }: { size?: number }) => (
  <svg aria-hidden="true" {...base} width={size} height={size} strokeWidth={2}>
    <path d="M12 4v11M8 11l4 4 4-4" />
    <path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
  </svg>
);

/** 경고 세모 */
export const WarnIcon = ({ size = 18 }: { size?: number }) => (
  <svg aria-hidden="true" {...base} width={size} height={size} strokeWidth={2}>
    <path d="M12 4l9 16H3z" />
    <path d="M12 10v4M12 17.2v.1" />
  </svg>
);

/** 열 수 없는 파일 */
export const BadFileIcon = ({ size = 26 }: { size?: number }) => (
  <svg aria-hidden="true" {...base} width={size} height={size} strokeWidth={1.8}>
    <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z" />
    <path d="M14 3.5V8h4" />
    <path d="M10 13l4 4M14 13l-4 4" />
  </svg>
);

/** 열쇠 (AI 키) */
export const KeyIcon = ({ size = 20 }: { size?: number }) => (
  <svg aria-hidden="true" {...base} width={size} height={size} strokeWidth={1.9}>
    <circle cx="8" cy="14" r="3.5" />
    <path d="M10.5 11.5L19 3M16 6l2.5 2.5M14 8l2 2" />
  </svg>
);
