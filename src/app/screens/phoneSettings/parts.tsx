import { Icon } from "@app/ui";
import { COPY as T } from "./copy";

/** 옆으로 넘어간 화면의 머리: 뒤로 · 제목 · (저장) */
export function Bar({
  title,
  onBack,
  save,
}: {
  title: string;
  onBack: () => void;
  /** 바뀐 것이 있을 때만 흰 저장 */
  save?: { on: boolean; onSave: () => void };
}) {
  return (
    <div className="ps-bar">
      <button
        type="button"
        className="ps-round glass-button tap"
        aria-label={T.back}
        onClick={onBack}
      >
        <Icon name="chevronLeft" size={22} stroke={1.9} />
      </button>
      <span className="ps-bar-title">{title}</span>
      {save ? (
        <button
          type="button"
          className="ps-save tap"
          data-on={save.on}
          aria-disabled={!save.on}
          onClick={() => save.on && save.onSave()}
        >
          {T.save}
        </button>
      ) : (
        <span className="ps-round-gap" aria-hidden="true" />
      )}
    </div>
  );
}

/** 칸 나눈 고르기 (맑게 · 보통 · 진하게 같은 것) */
export function Seg<Id extends string>({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: readonly { id: Id; label: string }[];
  value: Id;
  onPick: (id: Id) => void;
}) {
  return (
    <div
      className="ps-seg glass-dock"
      role="radiogroup"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((it) => (
        // biome-ignore lint/a11y/useSemanticElements: 칸을 누르는 단추에 radio 역할을 준다
        <button
          key={it.id}
          type="button"
          role="radio"
          aria-checked={value === it.id}
          className="ps-seg-btn"
          onClick={() => onPick(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
