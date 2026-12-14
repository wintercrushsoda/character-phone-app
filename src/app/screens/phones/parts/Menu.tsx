import { Icon } from "@app/ui";
import type { ComponentProps } from "react";
import { arrange, type MenuLayout } from "../menuLayout";
import { EditList } from "./MenuEdit";

export interface MenuItem {
  /** 순서·숨김을 저장할 때 쓰는 이름표. 바꾸면 저장된 배치가 풀린다 */
  id: string;
  icon: ComponentProps<typeof Icon>["name"];
  label: string;
  /** 오른쪽에 흐리게 보이는 값 (개수, 지금 고른 배경 이름 등) */
  value?: string;
  /** 값 앞 빨간 점 (백업이 오래됨 등) */
  alert?: boolean;
  /** 작은 이름표로 나누는 묶음 ("모든 폰" · "이 폰", 시안 S3). 없으면 한 묶음 */
  group?: string;
  onPick: () => void;
}

/**
 * 메뉴. 모바일은 아래에서 올라오는 서랍(위로 쓸어올려도 열림), PC는 독 바로 위에 뜨는 창.
 * 안은 E4 목록 모양: 손잡이 → 제목(오른쪽 편집 알약) → 묶음 카드(아이콘·이름·값·>) → 닫기.
 * 편집(시안 Q1·Q2)을 누르면 보이는 항목·숨긴 항목 두 묶음으로 바뀌고 순서를 바꿀 수 있다.
 * 서랍 위치(translateY)는 끄는 동안 손을 따라가야 해서 밖에서 받는다.
 */
export function Menu({
  wide,
  open,
  drawerY,
  dragging,
  label,
  heading,
  editHeading,
  items,
  layout,
  editing,
  onEditing,
  onLayout,
  onClose,
}: {
  wide: boolean;
  open: boolean;
  /** 모바일 서랍이 내려가 있는 거리 (0 = 다 열림, DRAWER_H = 닫힘) */
  drawerY: number;
  dragging: boolean;
  /** 창 이름 (화면 읽기 프로그램용) */
  label: string;
  /** 창 위 가운데 제목 */
  heading: string;
  /** 편집 중 제목 ("메뉴 편집") */
  editHeading: string;
  items: MenuItem[];
  /** 저장된 순서·숨김 */
  layout: MenuLayout | undefined;
  editing: boolean;
  onEditing: (on: boolean) => void;
  onLayout: (layout: MenuLayout) => void;
  onClose: () => void;
}) {
  const { shown } = arrange(items, layout);
  const shownRatio = wide ? (open ? 1 : 0) : 1 - drawerY / DRAWER_H;
  return (
    <>
      <div
        className={wide ? "pm-scrim pm-scrim--clear" : "pm-scrim"}
        aria-hidden="true"
        onClick={onClose}
        style={{
          opacity: shownRatio,
          pointerEvents: open ? "auto" : "none",
          transition: dragging ? "none" : undefined,
        }}
      />
      <div
        role="dialog"
        aria-label={label}
        aria-hidden={!open}
        inert={!open}
        className={`glass-dark ${wide ? "pm-pop" : "pm-drawer"}`}
        data-open={open}
        style={
          wide
            ? undefined
            : {
                transform: `translateY(${drawerY}px)`,
                transition: dragging ? "none" : undefined,
              }
        }
      >
        {!wide && <div className="pm-drawer-handle" />}
        <div className="pm-menu-head">
          <p className="pm-menu-title">{editing ? editHeading : heading}</p>
          {editing ? (
            <button
              type="button"
              className="pm-menu-edit pm-menu-edit--done tap"
              onClick={() => onEditing(false)}
            >
              완료
            </button>
          ) : (
            <button type="button" className="pm-menu-edit tap" onClick={() => onEditing(true)}>
              편집
            </button>
          )}
        </div>
        {editing ? (
          <EditList items={items} layout={layout} onLayout={onLayout} />
        ) : (
          <>
            {shown.length > 0 ? (
              sectionsOf(shown).map(([group, list]) => (
                <div key={group ?? "all"} className="pm-menu-section">
                  {group && <p className="pm-menu-group">{group}</p>}
                  <div className="pm-menu-list">
                    {list.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="pm-menu-row"
                        aria-label={item.label}
                        onClick={item.onPick}
                      >
                        <span className="pm-menu-icon" aria-hidden>
                          <Icon name={item.icon} size={18} stroke={1.7} />
                        </span>
                        <span className="pm-menu-main">
                          <span className="pm-menu-label">{item.label}</span>
                          <span className="pm-menu-value num" aria-hidden>
                            {item.alert && <span className="pm-menu-dot" />}
                            {item.value}
                            <Icon name="chevronRight" size={14} stroke={2} />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="pm-menu-empty">
                모든 항목을 숨겼어요.
                <br />
                오른쪽 위 편집에서 다시 보이게 할 수 있어요.
              </p>
            )}
            <button type="button" className="pm-menu-close tap" onClick={onClose}>
              닫기
            </button>
          </>
        )}
      </div>
    </>
  );
}

/** 묶음 이름이 처음 나온 순서대로 나눈다. 묶음이 없는 항목은 이름표 없이 한 묶음 */
function sectionsOf(items: MenuItem[]): [string | undefined, MenuItem[]][] {
  const out: [string | undefined, MenuItem[]][] = [];
  for (const item of items) {
    const found = out.find(([g]) => g === item.group);
    if (found) found[1].push(item);
    else out.push([item.group, [item]]);
  }
  return out;
}

/** 서랍이 다 내려갔을 때의 거리. 두 묶음 줄 5개짜리 메뉴(약 460px)를 화면 밖으로 보낼 만큼 */
export const DRAWER_H = 500;
