import type { ReactNode } from "react";
import { COPY } from "../copy";

/** 이름처럼 한 줄 칸 (작은 이름표가 칸 안에 있다) */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  big = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  /** 이름 칸은 글자를 크고 굵게 */
  big?: boolean;
}) {
  return (
    <label className={`pf-box pf-field glass-widget${big ? " pf-field--name" : ""}`}>
      <span className="pf-field-label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/** 제목 + (오른쪽 덧붙이) + 내용 + 아래 안내 한 줄 */
export function Section({
  title,
  aside,
  hint,
  far = false,
  children,
}: {
  title: string;
  aside?: ReactNode;
  hint?: ReactNode;
  /** 큰 묶음이 바뀔 때 조금 더 띄운다 */
  far?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`pf-section${far ? " pf-section--far" : ""}`}>
      <div className="pf-section-head">
        <h2 className="pf-section-title">{title}</h2>
        {aside}
      </div>
      {children}
      {hint && <p className="pf-hint">{hint}</p>}
    </section>
  );
}

/** 여러 줄 글 칸. 높이는 시안대로 칸마다 정한다 */
export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  height,
  flash = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  height: number;
  /** 방금 바뀐 칸: 포인트 색 테두리를 잠깐 두른다 (대화 가져오기 I1) */
  flash?: boolean;
}) {
  return (
    <div className="pf-box glass-widget" data-flash={flash || undefined}>
      <textarea
        className="pf-area"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        style={{ height }}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** 글자 수 */
export function Count({ text }: { text: string }) {
  return <span className="pf-count num">{COPY.count(text.length)}</span>;
}

/** 몇 개 중 하나 고르기 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onPick,
  small = false,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onPick: (value: T) => void;
  small?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={small ? "pf-seg pf-seg--small" : "pf-seg glass-widget"}
    >
      {options.map(([id, text]) => (
        // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** 이름이 비었을 때 */
export function NameWarning() {
  return <p className="pf-warn">{COPY.nameMissing}</p>;
}
