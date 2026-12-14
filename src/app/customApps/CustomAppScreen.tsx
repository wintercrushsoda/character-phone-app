import { StatusBar } from "@app/shell";
import { Icon, type IconName } from "@app/ui";
import { BASE_GLYPHS, ICON_GLYPHS } from "@core/phoneSettings";
import type { Phone } from "@core/types";
import { Component, type ReactNode } from "react";
import type { LoadedCustomApp } from "./types";

/**
 * 내 앱의 틀: 다른 앱과 같은 덮개 + 상태줄 + 큰 제목(28) 아래에 앱 내용.
 * 앱 안에서 오류가 나도 폰 전체가 멈추지 않게 그 앱만 안내로 바꾼다.
 */
export function CustomAppScreen({
  app,
  phone,
  now,
  battery,
  close,
}: {
  app: LoadedCustomApp;
  phone: Phone;
  now: number;
  battery: number | null;
  close: () => void;
}) {
  const { App } = app;
  return (
    <div className="ca" data-app={app.id}>
      <StatusBar now={now} battery={battery} />
      <div className="ca-body">
        <h1 className="ca-title">{app.title || app.name}</h1>
        <Guard name={app.name}>
          <App phone={phone} now={now} close={close} />
        </Guard>
      </div>
    </div>
  );
}

/**
 * 홈 화면 아이콘 안 그림. 앱 아이콘 세트(A1)의 그림 이름이면 같은 규칙(24칸·굵기 1.7)으로,
 * 다른 기본 아이콘 이름이면 선 아이콘, 아니면 글자(이모지) 그대로.
 */
export function CustomAppGlyph({ icon }: { icon: string }) {
  const set = (BASE_GLYPHS as Record<string, string>)[icon] ?? glyphPathOf(icon);
  if (set)
    return (
      <svg
        width={30}
        height={30}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={set} />
      </svg>
    );
  if (/^[a-zA-Z]+$/.test(icon)) return <Icon name={icon as IconName} size={30} stroke={1.6} />;
  return <span className="ca-glyph">{icon}</span>;
}

class Guard extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error(`[내 앱] ${this.props.name} 에서 오류가 났어요`, e);
  }
  render() {
    if (this.state.failed)
      return <p className="ca-error">이 앱에 문제가 생겼어요. 코드를 고친 뒤 다시 열어 주세요.</p>;
    return this.props.children;
  }
}

/** 바꾸기용 그림 16개 이름(heart, star …)도 내 앱 아이콘으로 쓸 수 있다 */
const glyphPathOf = (id: string): string | undefined => ICON_GLYPHS.find(([g]) => g === id)?.[2];
