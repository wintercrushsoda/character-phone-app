import { useBackupStatus } from "@app/backup";
import { DEVICES_ENABLED } from "@app/devices";
import { useUpdateReady } from "@app/diag";
import { INSTALL_ENABLED, useInstalledList } from "@app/install";
import {
  aiSettingsHref,
  backupHref,
  devicesHref,
  homeHref,
  navigate,
  openAppNext,
  phoneHref,
  phoneInstallHref,
  phoneNewHref,
  phonePairsHref,
  phoneWallpaperHref,
  profilesHref,
  useBackLayer,
  useBattery,
  useNow,
  useViewport,
} from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon, NOT_YET, useToast } from "@app/ui";
import { summarizePhone } from "@core/summary";
import type { AccountData, Phone, PhoneColors } from "@core/types";
import { lookName, wallpaperOf } from "@core/wallpaper";
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { BACKUP_COPY, BackupNudge, RestoredSheet } from "../backup";
import { GuidePill, useGuidePillShown } from "../guide";
import { PHONE_INSTALL_COPY as INSTALL_COPY } from "../install";
import { dragOffset, keyIndex, releaseIndex } from "./carousel";
import { markPhoneEnter } from "./handoff";
import { computeLayout } from "./layout";
import { Backdrop } from "./parts/Backdrop";
import { DeletePhoneSheet } from "./parts/DeletePhone";
import { Dock } from "./parts/Dock";
import { DRAWER_H, Menu, type MenuItem } from "./parts/Menu";
import { AddCard, PhoneCard } from "./parts/PhoneCard";
import { PhoneContext } from "./parts/PhoneContext";
import { useMenuLayouts } from "./useMenuLayouts";
import "./phones.css";

const ADD_COLORS: PhoneColors = { bg: "#22222A", c1: "#3A3A44", c2: "#16161B", soft: "#F4F1F3" };
const INDEX_KEY = "cp:ui:phones-index";
/** 메뉴 묶음 이름표 (시안 S3) */
const ALL = "모든 폰";
const THIS = "이 폰";

/** 다음에 폰 관리를 열면 이 순서의 폰을 가운데에 둔다 (새 폰을 만든 뒤) */
export function focusPhoneNext(index: number) {
  sessionStorage.setItem(INDEX_KEY, String(index));
}

/** 폰 관리에서 지금 가운데 있는 폰 (앱 설정의 "폰 설정 열기"가 쓴다, 시안 S3). 없으면 첫 폰 */
export function centeredPhone<T>(phones: T[]): T | undefined {
  const i = Number(sessionStorage.getItem(INDEX_KEY)) || 0;
  return phones[Math.min(i, phones.length - 1)];
}

/**
 * 그 폰에 들어가 폰 설정 앱을 바로 연다. 잠금화면은 건너뛰고, 잠금 암호가 있으면 암호부터.
 * 폰 설정을 닫으면(뒤로 가기·홈 바) 열었던 곳(from: 폰 목록 또는 앱 설정)으로 바로 돌아온다.
 * rename이면 폰 설정의 이름 바꾸기 창까지 열어 둔다 (폰 카드 메뉴의 "이름 바꾸기")
 */
export function openPhoneSettings(
  phoneId: string,
  { rename = false, from = homeHref }: { rename?: boolean; from?: string } = {},
) {
  if (rename) sessionStorage.setItem(RENAME_KEY, phoneId);
  openAppNext(phoneId, "settings", "enter", from);
  navigate(phoneHref(phoneId));
}

const RENAME_KEY = "cp:ui:phone-rename";
/** 폰 설정이 열릴 때 이름 바꾸기 창을 바로 열지 (한 번만) */
export function takeRenameAsk(phoneId: string): boolean {
  const asked = sessionStorage.getItem(RENAME_KEY) === phoneId;
  if (asked) sessionStorage.removeItem(RENAME_KEY);
  return asked;
}

const DELETED_KEY = "cp:ui:phone-deleted";
/**
 * 폰을 지운 뒤 (시안 X1·X2): 폰 목록에서 옆 폰을 가운데에 두고 알림 알약을 띄운다.
 * 폰 안(폰 설정)에서 지웠을 때도 폰 목록이 새로 열리며 이 값을 읽는다
 */
export function markPhoneDeleted(index: number, message: string) {
  focusPhoneNext(Math.max(0, index));
  sessionStorage.setItem(DELETED_KEY, message);
}

/**
 * 폰 관리 화면. 가운데 폰 하나가 주인공이고, 좌우로 넘겨 다른 폰을 본다.
 * 모바일: 쓸어 넘기기 + 위로 쓸어올려 메뉴. PC: 화살표·키보드·휠·옆 카드 누르기 + 독 위 메뉴 창.
 */
export function PhonesScreen({
  data,
  savePhone,
  phase,
}: {
  data: AccountData;
  savePhone: (phone: Phone) => void;
  /**
   * 폰 뒤에 깔린 채 움직이는 중 (시안 M4). depart = 폰으로 들어가는 중(옆 카드가 비켜남),
   * arrive = 폰에서 나오는 중(옆 카드·글자가 돌아옴). 가운데 카드 자리는 폰 화면이 맡는다.
   */
  phase?: "depart" | "arrive";
}) {
  const toast = useToast();
  const now = useNow();
  const guidePill = useGuidePillShown();
  const battery = useBattery();
  const { width, height } = useViewport();
  const L = computeLayout(width, height);
  const step = L.cardW + L.gap;

  const phones = data.phones;
  const last = phones.length; // 마지막 칸은 "새 폰 추가"
  const [index, setIndexRaw] = useState(() =>
    Math.min(last, Number(sessionStorage.getItem(INDEX_KEY)) || 0),
  );
  const [dx, setDx] = useState(0);
  const [axis, setAxis] = useState<"x" | "y" | "none" | null>(null);
  const [dragging, setDragging] = useState(false);
  // 아래에서 올라오는 창: 메뉴 또는 꾸미기
  const [sheet, setSheetRaw] = useState<"menu" | "decorate" | null>(null);
  // 편집 중(시안 Q1·Q2). 창을 닫거나 바꾸면 편집도 끝난다
  const [editing, setEditing] = useState(false);
  const setSheet = (next: typeof sheet | ((s: typeof sheet) => typeof sheet)) => {
    setSheetRaw(next);
    setEditing(false);
  };
  const { layouts, save: saveLayout } = useMenuLayouts();
  const menuOpen = sheet !== null;
  // 열면 지금 창을 그대로 두고, 아무것도 없었으면 메뉴
  const setMenuOpen = (open: boolean) => setSheet(open ? (sheet ?? "menu") : null);
  const [drawerDrag, setDrawerDrag] = useState<number | null>(null);
  // 폰 카드 메뉴(길게 누르기·오른쪽 클릭) → 지우기 창 → 지운 뒤 알약 (시안 X1·X2)
  const [ctx, setCtx] = useState(false);
  const [deleting, setDeleting] = useState<Phone | null>(null);
  const [done, setDone] = useState(() => {
    const text = sessionStorage.getItem(DELETED_KEY);
    sessionStorage.removeItem(DELETED_KEY);
    return text;
  });
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 3600);
    return () => clearTimeout(t);
  }, [done]);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useBackLayer(ctx, () => setCtx(false));
  // 뒤로 가기 = 메뉴·꾸미기 창 닫기
  useBackLayer(menuOpen, () => setSheet(null));
  const g = useRef({ x: 0, y: 0, lastX: 0, lastY: 0, t: 0, vx: 0, vy: 0, moved: false });
  const wheel = useRef({ acc: 0, lockUntil: 0 });
  const root = useRef<HTMLElement>(null);

  // 처음부터 키보드 ← → 가 먹도록 화면에 초점을 둔다
  useEffect(() => {
    if (!phase) root.current?.focus({ preventScroll: true });
  }, [phase]);

  const go = (n: number) => {
    const i = Math.max(0, Math.min(last, n));
    setIndexRaw(i);
    sessionStorage.setItem(INDEX_KEY, String(i));
    setDx(0);
  };

  const current = phones[index];
  // 바깥 배경 (꾸미기 P-07, K4): 따로 고른 바깥 배경이 있으면 그것, 없으면 잠금화면 배경.
  // 사진이면 그 사진을 크게 흐려서 깔고, 색 분위기는 그 배경의 색 묶음을 따른다
  const wall = current ? wallpaperOf(current) : null;
  const backdrop = wall ? (wall.ownOutside ? wall.outside : wall.lock) : null;
  const colors = backdrop?.colors ?? ADD_COLORS;
  const title = current?.name ?? "새 폰";
  // 손을 따라가는 지금 위치 (시안 V1·V2): 오른쪽으로 끌면 앞 폰 쪽
  const swiping = dragging && axis === "x";
  const pos = index - dx / step;
  const shown = Math.max(0, Math.min(last, Math.round(pos)));
  const shownPhone = phones[shown];
  const shownTitle = shownPhone?.name ?? "새 폰";
  const nameOpacity = Math.max(0, 1 - 2 * Math.abs(pos - shown));
  const summaries = phones.map((p) => summarizePhone(data, p, now));
  const notYet = () => toast(NOT_YET);
  const backup = useBackupStatus(now);
  const installedIds = useInstalledList();
  const updateReady = useUpdateReady();
  const pick = (fn: () => void) => () => {
    setSheet(null);
    fn();
  };
  const menuItems: MenuItem[] = [
    {
      // 캐릭터와 나를 한 목록으로 (시안 S1 B안)
      id: "profiles",
      group: ALL,
      icon: "person",
      label: "프로필",
      value: String(data.characters.length + data.personas.length),
      onPick: pick(() => navigate(profilesHref)),
    },
    {
      id: "devices",
      group: ALL,
      icon: "device",
      label: "기기",
      // ① 바로 쓰기에는 서버가 없어서 기기 연결이 없다
      onPick: pick(DEVICES_ENABLED ? () => navigate(devicesHref) : notYet),
    },
    {
      // 시안 B1: 프로필 · 기기 · 백업 · 설정. 값은 마지막 백업이 며칠 전인지, 오래되면 빨간 점
      id: "backup",
      group: ALL,
      icon: "export",
      label: "백업",
      value: BACKUP_COPY.menuValue(backup.days),
      alert: backup.over,
      onPick: pick(() => navigate(backupHref)),
    },
    {
      // 폰 밖 = 모든 폰에 같은 것 (시안 S3). 새 버전이 올라왔으면 백업처럼 빨간 점 (D-08)
      id: "settings",
      group: ALL,
      icon: "sliders",
      label: "앱 설정",
      value: updateReady ? "새 버전" : ALL,
      alert: updateReady,
      onPick: pick(() => navigate(aiSettingsHref)),
    },
    // 폰 안 = 이 폰만: 가운데 폰의 폰 설정 앱으로 바로 (시안 S3)
    ...(current
      ? [
          {
            id: "phoneSettings",
            group: THIS,
            icon: "device" as const,
            label: `${current.name} 설정`,
            value: "폰 안에서 열기",
            onPick: pick(() => openPhoneSettings(current.id)),
          },
        ]
      : []),
  ];
  // 꾸미기: 이 폰의 페어(담기·빼기·순서) + 배경(P-07) + 잠금 암호 지우기 (잊었을 때 여기서 지운다, 결정 0009)
  const decorateItems: MenuItem[] = current
    ? [
        {
          id: "pairs",
          icon: "pairs",
          label: "페어",
          value: String(current.pairIds.length),
          onPick: pick(() => navigate(phonePairsHref(current.id))),
        },
        {
          id: "wallpaper",
          icon: "photo",
          label: "배경",
          value: lookName(wallpaperOf(current).home),
          onPick: pick(() => navigate(phoneWallpaperHref(current.id))),
        },
        // 이 폰만 홈 화면에 따로 설치 (시안 E6, S-01). ② 내 서버만
        ...(INSTALL_ENABLED
          ? [
              {
                id: "install",
                icon: "install" as const,
                label: INSTALL_COPY.menuLabel,
                value: installedIds.includes(current.id) ? INSTALL_COPY.menuDone : undefined,
                // 설치 창은 처음 읽은 설치 정보로 준비돼서, 그 폰 설치 정보로 새로 연다.
                // 창을 닫으면 뒤로 가기가 일어나 새로 열기를 막으므로 닫지 않고 바로 옮긴다
                onPick: () => location.assign(phoneInstallHref(current.id)),
              },
            ]
          : []),
        ...(current.passcode
          ? [
              {
                id: "clearPasscode",
                icon: "unlock" as const,
                label: "암호 지우기",
                onPick: pick(() => {
                  savePhone({ ...current, passcode: "" });
                  toast("잠금 암호를 지웠어요");
                }),
              },
            ]
          : []),
      ]
    : [];
  const drawerY = drawerDrag ?? (menuOpen ? 0 : DRAWER_H);

  const open = (e: MouseEvent, id: string) => {
    e.preventDefault();
    if (g.current.moved) return;
    markPhoneEnter();
    navigate(phoneHref(id));
  };

  const onDown = (e: PointerEvent) => {
    if (L.wide && menuOpen) return;
    // 가운데 폰 카드를 0.5초 누르고 있으면 카드 메뉴 (마우스는 오른쪽 클릭으로 연다)
    clearTimeout(hold.current);
    if (
      e.pointerType !== "mouse" &&
      !menuOpen &&
      (e.target as Element).closest('.pm-card[data-center="true"]')
    ) {
      hold.current = setTimeout(() => {
        g.current.moved = true;
        setDragging(false);
        setAxis(null);
        setCtx(true);
      }, 500);
    }
    g.current = {
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      t: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    };
    setDragging(true);
    setAxis(null);
  };

  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const s = g.current;
    const rx = e.clientX - s.x;
    const ry = e.clientY - s.y;
    const t = performance.now();
    const dt = Math.max(t - s.t, 1);
    s.vx = (e.clientX - s.lastX) / dt;
    s.vy = (e.clientY - s.lastY) / dt;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.t = t;
    let ax = axis;
    if (!ax) {
      if (Math.abs(rx) < 8 && Math.abs(ry) < 8) return;
      clearTimeout(hold.current);
      ax = Math.abs(ry) > Math.abs(rx) ? (L.wide ? "none" : "y") : menuOpen ? "none" : "x";
      if (ax !== "none") {
        s.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      setAxis(ax);
    }
    if (ax === "x") setDx(dragOffset(rx, index, last));
    if (ax === "y") setDrawerDrag(Math.max(0, Math.min(DRAWER_H, (menuOpen ? 0 : DRAWER_H) + ry)));
  };

  const onUp = () => {
    clearTimeout(hold.current);
    if (!dragging) return;
    const s = g.current;
    if (axis === "x") go(releaseIndex(index, dx, s.vx, last));
    if (axis === "y") {
      const y = drawerDrag ?? DRAWER_H;
      setMenuOpen(s.vy < -0.5 ? true : s.vy > 0.5 ? false : y < DRAWER_H / 2);
      setDrawerDrag(null);
    }
    setDragging(false);
    setAxis(null);
    // 끌기가 끝난 뒤 바로 오는 click은 무시하고, 그다음부터 다시 받는다
    setTimeout(() => {
      s.moved = false;
    }, 0);
  };

  return (
    <main
      ref={root}
      className="pm"
      data-wide={L.wide}
      data-phase={phase}
      data-swiping={swiping || undefined}
      style={phoneColorVars(colors)}
      tabIndex={-1}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => {
        if (!current || menuOpen || deleting) return;
        if (!(e.target as Element).closest('.pm-card[data-center="true"]')) return;
        e.preventDefault();
        clearTimeout(hold.current);
        setCtx(true);
      }}
      onKeyDown={(e) => {
        if (ctx || deleting) {
          if (e.key === "Escape") setCtx(false);
          return;
        }
        if (e.key === "Escape") {
          setMenuOpen(false);
          return;
        }
        if (menuOpen) return;
        const to = keyIndex(e.key, index, last);
        if (to !== null) {
          e.preventDefault();
          go(to);
        }
      }}
      onWheel={(e) => {
        if (menuOpen) return;
        const w = wheel.current;
        const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const t = performance.now();
        // 한 번 굴리면 한 장. 관성으로 이어지는 움직임은 무시
        if (t < w.lockUntil) {
          w.lockUntil = Math.max(w.lockUntil, t + 140);
          return;
        }
        w.acc += d;
        if (Math.abs(w.acc) > 40) {
          go(index + (w.acc > 0 ? 1 : -1));
          w.acc = 0;
          w.lockUntil = t + 420;
        }
      }}
    >
      <Backdrop
        phones={phones}
        index={index}
        pos={pos}
        dragging={dragging && axis === "x"}
        addColors={ADD_COLORS}
      />
      <div className="pm-veil" aria-hidden="true" />

      <header className="pm-head" style={{ paddingInline: L.headerPad }}>
        {/* 이름은 반을 넘기면 바뀐다: 옛 이름은 반 전에 사라지고 새 이름이 이어서 나타난다 (V1) */}
        <div
          key={shown}
          className="pm-head-text"
          data-swap={!swiping || undefined}
          style={{ opacity: swiping ? nameOpacity : 1 }}
        >
          <h1 className="pm-title">{shownTitle}</h1>
          <p className="pm-sub">
            {shownPhone
              ? (summaries[shown]?.pairLabel ?? "")
              : "캐릭터와 나를 골라 새 폰을 만들어요"}
          </p>
        </div>
        <span className="pm-counter num">
          {shownPhone ? `${shown + 1} / ${phones.length}` : "새 폰"}
        </span>
      </header>

      <div className="pm-track-area" style={{ top: L.top, height: L.cardH }}>
        <div
          className="pm-track"
          style={{
            gap: L.gap,
            paddingLeft: L.padLeft,
            transform: `translateX(${-index * step + dx}px)`,
            transition: dragging && axis === "x" ? "none" : undefined,
          }}
        >
          {summaries.map((s, n) => (
            <PhoneCard
              key={s.phone.id}
              href={phoneHref(s.phone.id)}
              summary={s}
              distance={Math.abs(n - pos)}
              held={ctx && n === index}
              width={L.cardW}
              height={L.cardH}
              radius={L.radius}
              scale={L.scale}
              now={now}
              battery={battery}
              label={n === index ? `${s.phone.name} 열기` : `${s.phone.name} 보기`}
              onClick={(e) => {
                if (n === index) return open(e, s.phone.id);
                e.preventDefault();
                if (!g.current.moved) go(n);
              }}
            />
          ))}
          <AddCard
            distance={Math.abs(last - pos)}
            width={L.cardW}
            height={L.cardH}
            radius={L.radius}
            label={index === last ? "새 폰 만들기" : "새 폰 추가 화면으로 넘기기"}
            onClick={() => {
              if (g.current.moved) return;
              if (index === last) navigate(phoneNewHref);
              else go(last);
            }}
          />
        </div>

        {L.wide && (
          <>
            <button
              type="button"
              className="pm-arrow pm-arrow--prev glass-button"
              aria-label="이전 폰"
              title="이전 폰 (← 키)"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              <Icon name="chevronLeft" size={22} stroke={2.2} />
            </button>
            <button
              type="button"
              className="pm-arrow pm-arrow--next glass-button"
              aria-label="다음 폰"
              title="다음 폰 (→ 키)"
              disabled={index === last}
              onClick={() => go(index + 1)}
            >
              <Icon name="chevronRight" size={22} stroke={2.2} />
            </button>
          </>
        )}
      </div>

      <Dock
        label={`${title} 할 일`}
        openHref={current ? phoneHref(current.id) : null}
        onOpen={(e) => current && open(e, current.id)}
        onCreate={() => navigate(phoneNewHref)}
        onDecorate={() => (decorateItems.length ? setSheet("decorate") : notYet())}
        onMenu={() => setSheet((s) => (s === "menu" ? null : "menu"))}
        menuOpen={sheet === "menu"}
      />
      <Menu
        wide={L.wide}
        open={menuOpen}
        drawerY={drawerY}
        dragging={drawerDrag !== null}
        label={sheet === "decorate" ? `${title} 꾸미기` : "메뉴"}
        heading={sheet === "decorate" ? "꾸미기" : "메뉴"}
        editHeading={sheet === "decorate" ? "꾸미기 편집" : "메뉴 편집"}
        items={sheet === "decorate" ? decorateItems : menuItems}
        layout={layouts[sheet === "decorate" ? "decorate" : "menu"]}
        editing={editing}
        onEditing={setEditing}
        onLayout={(l) => saveLayout(sheet === "decorate" ? "decorate" : "menu", l)}
        onClose={() => setMenuOpen(false)}
      />
      {/* 길잡이 알약과 백업 알림은 같은 자리라, 길잡이 알약이 있으면 백업 알림은 뒤로 미룬다 */}
      {ctx && current && (
        <PhoneContext
          name={current.name}
          style={
            L.wide
              ? { left: `calc(50% + ${L.cardW / 2 + 16}px)`, top: L.top + 80 }
              : { right: 24, top: L.top + Math.round(L.cardH * 0.57) }
          }
          onClose={() => setCtx(false)}
          onSettings={() => openPhoneSettings(current.id)}
          onRename={() => openPhoneSettings(current.id, { rename: true })}
          onDecorate={() => (decorateItems.length ? setSheet("decorate") : notYet())}
          onDelete={() => setDeleting(current)}
        />
      )}
      {deleting && (
        <DeletePhoneSheet
          phone={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(text, at) => {
            setDeleting(null);
            go(at);
            setDone(text);
          }}
        />
      )}
      {done && (
        <div className="pm-done" role="status">
          <Icon name="check" size={18} stroke={2.2} />
          {done}
        </div>
      )}
      <GuidePill hidden={menuOpen || !!phase || !!done} />
      <BackupNudge now={now} hidden={menuOpen || !!phase || guidePill || !!done} />
      <RestoredSheet />
    </main>
  );
}
