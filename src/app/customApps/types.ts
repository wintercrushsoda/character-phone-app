import type { IconName } from "@app/ui";
import type { Phone } from "@core/types";
import type { ReactNode } from "react";

/** 내 앱 화면이 받는 것 */
export interface CustomAppProps {
  /** 지금 열린 폰 (이름, 색 등) */
  phone: Phone;
  /** 지금 시각 (1초마다 바뀐다) */
  now: number;
  /** 앱 닫고 홈으로 */
  close: () => void;
}

/**
 * 내 앱 하나 (src/custom-apps/<폴더>/index.tsx 가 export default 로 내보낸다).
 * 폴더 이름이 앱의 고유 이름이 된다.
 */
export interface CustomApp {
  /** 홈 화면 아이콘 아래 이름 (짧게, 4~5글자) */
  name: string;
  /** 아이콘: 앱 아이콘 세트 그림 이름("water", "heart", "star" …) 또는 이모지 한 개("🌤") */
  icon: string | IconName;
  /** 앱 화면 위쪽 큰 제목. 비우면 name을 쓴다 */
  title?: string;
  /** true면 홈 화면에 안 보인다 (지우지 않고 잠깐 숨기기) */
  hidden?: boolean;
  /** 앱 화면 내용 */
  App: (props: CustomAppProps) => ReactNode;
}

/** 목록에 올라간 내 앱 (폴더 이름이 붙는다) */
export interface LoadedCustomApp extends CustomApp {
  id: string;
}
