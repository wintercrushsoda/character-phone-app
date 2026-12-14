import { Presence } from "@app/shell";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import type { PhoneColors } from "@core/types";
import type { ReactNode } from "react";
import { COPY } from "../copy";

/**
 * 캐릭터·나·페어 화면의 틀: 무채색 흐린 배경 → 머리(뒤로 · 제목 · 주 행동) → 아래로 넘기는 본문.
 * 서랍(확인 창)은 sheet로 받아 맨 위에 띄운다.
 * colors를 주면 그 폰의 배경 색을 깐다 (폰 하나에 대한 화면: 폰의 페어, 새 폰).
 * big을 켜면 E5 목록 화면 모양: 64px 머리에는 뒤로와 주 행동만, 제목은 본문 맨 위에 크게(34) + 개수.
 */
export function Page({
  title,
  backLabel,
  onBack,
  action,
  sheet,
  colors,
  big,
  count,
  children,
}: {
  title: string;
  backLabel: string;
  onBack: () => void;
  action?: ReactNode;
  sheet?: ReactNode;
  colors?: PhoneColors;
  /** 목록 화면의 큰 제목 (E5) */
  big?: boolean;
  /** 큰 제목 옆 개수 */
  count?: number;
  children: ReactNode;
}) {
  return (
    <main
      className="pf"
      data-tint={colors ? "phone" : undefined}
      data-big={big || undefined}
      style={colors ? phoneColorVars(colors) : undefined}
    >
      <div className="pf-bg" aria-hidden="true">
        <span className="pf-blob pf-blob--1" />
        <span className="pf-blob pf-blob--2" />
      </div>
      <div className="pf-veil" aria-hidden="true" />
      <header className="pf-head">
        <button
          type="button"
          className="pf-back glass-button tap"
          aria-label={backLabel}
          onClick={onBack}
        >
          <Icon name="chevronLeft" size={20} stroke={1.8} />
        </button>
        {big ? <span /> : <h1 className="pf-title">{title}</h1>}
        <div className="pf-head-end">{action}</div>
      </header>
      <div className="pf-scroll">
        <div className="pf-inner">
          {big && (
            <div className="pf-big">
              <h1 className="pf-big-title">{title}</h1>
              {count !== undefined && <span className="pf-big-count num">{count}</span>}
            </div>
          )}
          {children}
        </div>
      </div>
      <Presence value={sheet || null}>{(s) => s}</Presence>
    </main>
  );
}

/** 머리 오른쪽의 저장·만들기. 고친 것이 있고 저장할 수 있을 때만 켜진다 */
export function SaveButton({
  label,
  on,
  onSave,
}: {
  label: string;
  on: boolean;
  onSave: () => void;
}) {
  return (
    <button
      type="button"
      className="pf-save"
      data-on={on}
      aria-disabled={!on}
      onClick={() => on && onSave()}
    >
      {label}
    </button>
  );
}

/** 주소의 번호로 찾지 못했을 때 */
export function Missing({ backLabel, onBack }: { backLabel: string; onBack: () => void }) {
  return (
    <Page title="" backLabel={backLabel} onBack={onBack}>
      <p className="pf-missing">{COPY.missing}</p>
    </Page>
  );
}
