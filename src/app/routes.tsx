import { type CustomAppKey, CustomAppScreen, findCustomApp, isCustomKey } from "@app/customApps";
import { DEVICES_ENABLED, useSession } from "@app/devices";
import { takeAutoOpen, updateGuide } from "@app/guide";
import {
  applyInstallHead,
  INSTALL_ENABLED,
  isStandalone,
  MANAGER_KEY,
  MANAGER_TARGET,
  phoneTarget,
  platformInfo,
  rememberPhones,
  useInstalled,
} from "@app/install";
import {
  AiSettings,
  BackupScreen,
  CalculatorApp,
  CalendarApp,
  CharacterEdit,
  ClockApp,
  DevicesScreen,
  FirstTalk,
  GuideScreen,
  type HomeAppId,
  HomeScreen,
  JoinScreen,
  LockScreen,
  MemoApp,
  MessengerApp,
  NewMessageBanner,
  PairEdit,
  PairNew,
  PasscodeEntry,
  PersonaEdit,
  PhoneInstall,
  PhoneNew,
  PhonePairs,
  PhoneSettingsApp,
  PhonesScreen,
  PhotosApp,
  ProfileList,
  phoneCardRect,
  SetupAiKey,
  SetupInstall,
  SetupPassword,
  SetupPC,
  SpendBanner,
  takePhoneEnter,
  WallpaperEdit,
} from "@app/screens";
import { PhoneFrame, reduced, Wallpaper } from "@app/shell";
import {
  goBack,
  guideHref,
  homeHref,
  joinHref,
  navigate,
  type OpenApp,
  parseRoute,
  phoneAppHref,
  phoneChatHref,
  phoneHref,
  rememberAppReturn,
  setupInstallHref,
  showInAddress,
  takeOpenApp,
  takeOpenChat,
  useAccountData,
  useActions,
  useBackLayer,
  useBattery,
  useNow,
  useRoute,
} from "@app/state";
import { type TabPhone, useTab } from "@app/tab";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import { startGuide } from "@core/guide";
import { entryMode, idleLockMs, settingsOf } from "@core/phoneSettings";
import { findPhone, summarizePhone } from "@core/summary";
import { phoneThemeOf, themeVars } from "@core/themes";
import type { AccountData, Phone, RoomId, Timestamp } from "@core/types";
import { blurPx, wallpaperOf } from "@core/wallpaper";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/** 주소 → 화면. `/`는 폰 관리, `/p/<폰ID>/`는 그 폰 안 화면, 나머지는 폰 밖의 만들기·편집 화면 */
export function Routes() {
  return DEVICES_ENABLED ? <DeviceGate /> : <AppRoutes />;
}

/**
 * ② 내 서버: 이 기기가 등록됐는지 먼저 본다 (D-01·D-02).
 * 등록 전이면 설치 비밀번호(E1), `/join/`이면 새 기기 연결(E5). 서버에 닿지 못하면 그대로 연다.
 */
function DeviceGate() {
  const route = useRoute();
  const session = useSession();
  // PC로 처음 열었으면 폰으로 옮겨 가게 QR (E0). "이 컴퓨터에서 먼저"를 누르면 이번엔 그냥 E1
  const [pcHere, setPcHere] = useState(false);
  if (session === undefined) return null;
  if (route.name === "join")
    return (
      <JoinScreen
        registered={!!session?.device}
        onDone={() => navigate(homeHref, { replace: true })}
      />
    );
  if (
    session &&
    !session.device &&
    session.deviceCount === 0 &&
    !pcHere &&
    platformInfo().platform === "pc"
  )
    return <SetupPC onHere={() => setPcHere(true)} />;
  if (session && !session.device)
    return (
      <SetupPassword
        session={session}
        onNext={() => {
          // 기기 등록 다음은 처음 쓰는 사람 길잡이 (시안 W1·W2)
          updateGuide(startGuide);
          navigate(guideHref, { replace: true });
        }}
        onJoin={() => navigate(joinHref)}
      />
    );
  return <AppRoutes />;
}

function AppRoutes() {
  const route = useRoute();
  const data = useAccountData();
  const { savePhone } = useActions();
  useInstallHead(route, data);
  useTab(tabPhoneOf(route, data));
  const managerInstalled = useInstalled(MANAGER_KEY);
  // ① 바로 쓰기를 처음 열면 폰 관리 대신 길잡이 (시안 W1·W2)
  useEffect(() => {
    if (route.name === "phones" && takeAutoOpen()) navigate(guideHref, { replace: true });
  }, [route.name]);
  if (!data) return null;
  // key: 주소의 번호가 바뀌면 고치던 내용을 새로 시작한다
  switch (route.name) {
    case "phone":
      return (
        <PhoneRoute
          key={route.phoneId}
          data={data}
          phoneId={route.phoneId}
          link={{ app: route.app, chat: route.chat }}
        />
      );
    case "profiles":
      return <ProfileList />;
    case "character":
      return <CharacterEdit key={route.id} id={route.id} />;
    case "persona":
      return <PersonaEdit key={route.id} id={route.id} />;
    case "pair":
      return <PairEdit key={route.id} id={route.id} />;
    case "phonePairs":
      return <PhonePairs key={route.phoneId} phoneId={route.phoneId} />;
    case "phoneWallpaper":
      return <WallpaperEdit key={route.phoneId} phoneId={route.phoneId} />;
    case "pairNew":
      return <PairNew key={route.phoneId} phoneId={route.phoneId} />;
    case "phoneNew":
      return <PhoneNew />;
    case "aiSettings":
      return (
        <AiSettings
          key={route.start ?? "main"}
          onBack={() => goBack(homeHref)}
          start={route.start}
        />
      );
    case "devices":
      return <DevicesScreen onBack={() => goBack(homeHref)} />;
    case "backup":
      return <BackupScreen onBack={() => goBack(homeHref)} />;
    case "setupKey": {
      // 3단계 설치 + 알림(E3). PC이거나 이미 설치한 앱으로 열었으면 건너뛴다
      const next = () =>
        navigate(
          INSTALL_ENABLED &&
            platformInfo().platform !== "pc" &&
            !isStandalone() &&
            !managerInstalled
            ? setupInstallHref
            : homeHref,
          { replace: true },
        );
      return <SetupAiKey onBack={() => goBack(homeHref)} onNext={next} onLater={next} />;
    }
    case "guide":
      return <GuideScreen />;
    case "setupInstall":
      return (
        <SetupInstall
          onBack={() => goBack(homeHref)}
          onDone={() => navigate(homeHref, { replace: true })}
        />
      );
    case "phoneInstall": {
      const phone = findPhone(data, route.phoneId);
      if (!phone) return <PhonesScreen data={data} savePhone={savePhone} />;
      return <PhoneInstall key={phone.id} data={data} phone={phone} />;
    }
    default:
      return <PhonesScreen data={data} savePhone={savePhone} />;
  }
}

/**
 * 머리의 설치 정보를 지금 주소에 맞춘다 (S-01). 폰 이름·색이 바뀌면 따라가고,
 * 다음에 그 폰 주소를 바로 열 때 쓰려고 이 기기에 적어 둔다 (app/install).
 */
function useInstallHead(route: ReturnType<typeof useRoute>, data: AccountData | null) {
  const phoneId = route.name === "phone" || route.name === "phoneInstall" ? route.phoneId : null;
  const phone = data && phoneId ? findPhone(data, phoneId) : null;
  const key = data
    ? data.phones.map((p) => `${p.id}${p.name}${p.colors.c1}${p.colors.soft}`).join()
    : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: 폰 이름·색이 바뀔 때만 다시 적는다 (key)
  useEffect(() => {
    if (data) rememberPhones(data.phones);
  }, [key]);
  useEffect(() => {
    if (phoneId) {
      if (phone) applyInstallHead(phoneTarget(phone));
    } else applyInstallHead(MANAGER_TARGET);
  }, [phoneId, phone]);
}

/**
 * 브라우저 탭 아이콘·제목 (시안 A2): 폰 주소면 그 폰 첫 페어 캐릭터 사진과 폰 이름, 아니면 앱 마크.
 */
function tabPhoneOf(route: ReturnType<typeof useRoute>, data: AccountData | null): TabPhone | null {
  const phoneId = route.name === "phone" || route.name === "phoneInstall" ? route.phoneId : null;
  const phone = data && phoneId ? findPhone(data, phoneId) : null;
  if (!data || !phone) return null;
  const pair = data.pairs.find((p) => p.id === phone.pairIds[0]);
  const ch = pair && data.characters.find((c) => c.id === pair.characterId);
  return {
    name: phone.name,
    character: ch ? { name: ch.name, photoId: ch.photoId } : null,
    colors: phone.colors,
    unread: summarizePhone(data, phone, Date.now()).unread,
  };
}

/** 폰 안 앱이 받는 것 */
interface AppContext {
  phone: Phone;
  now: number;
  battery: number | null;
  close: () => void;
  savePhone: (phone: Phone) => void;
  /** "대화 시작하기"로 들어왔으면 메신저에서 바로 열 페어 */
  startPair: string | null;
  /** 메신저를 열 때 바로 갈 대화방과 날 (달력의 "그날 대화 보기", 날이 없으면 새 메시지 배너) */
  jump: { roomId: RoomId; day?: Timestamp } | null;
  /** 다른 앱에서 메신저의 그 대화방, 그날로 */
  openDay: (roomId: RoomId, day: Timestamp) => void;
  /** 메신저에서 지금 연 페어 대화방 (주소창에 적는다). 친구 목록이면 null */
  onRoom: (pairId: string | null) => void;
}

/**
 * 홈 화면에서 여는 앱 목록. 새 앱은 화면 폴더를 만들고 여기에 한 줄 등록한다.
 * 나가기는 폰 틀의 홈 바가 맡는다 (앱 안에서 따로 닫기 버튼을 둘 수도 있다).
 */
const PHONE_APPS: Record<HomeAppId, (ctx: AppContext) => ReactNode> = {
  messenger: ({ phone, now, battery, startPair, jump, onRoom }) => (
    <MessengerApp
      key={jump ? `${jump.roomId}-${jump.day}` : "messenger"}
      phone={phone}
      now={now}
      battery={battery}
      startPair={startPair}
      jump={jump}
      onRoom={onRoom}
    />
  ),
  photos: ({ phone, now, battery, savePhone }) => (
    <PhotosApp phone={phone} now={now} battery={battery} savePhone={savePhone} />
  ),
  memo: ({ phone, now, battery }) => <MemoApp phone={phone} now={now} battery={battery} />,
  calendar: ({ phone, now, battery, openDay }) => (
    <CalendarApp phone={phone} now={now} battery={battery} onOpenDay={openDay} />
  ),
  calculator: ({ now, battery }) => <CalculatorApp now={now} battery={battery} />,
  clock: ({ battery }) => <ClockApp battery={battery} />,
  settings: ({ phone, now, battery, savePhone }) => (
    <PhoneSettingsApp phone={phone} now={now} battery={battery} savePhone={savePhone} />
  ),
};

function PhoneRoute({
  data,
  phoneId,
  link,
}: {
  data: AccountData;
  phoneId: string;
  /** 앱·대화방 바로가기 주소로 들어왔으면 그 앱·페어 */
  link: { app?: string; chat?: string };
}) {
  const now = useNow();
  const battery = useBattery();
  const { savePhone } = useActions();
  // 새 페어의 "대화 시작하기"로 왔으면 잠금을 푼 뒤 메신저 그 대화방이 바로 열린다
  const [fromChat] = useState(() => takeOpenChat(phoneId));
  // 처음 한 번만 그 대화방으로. 메신저를 닫았다 다시 열면 친구 목록부터
  const [startPair, setStartPair] = useState(() => fromChat ?? link.chat ?? null);
  // 바로가기 주소로 들어왔으면 맨 아래 칸은 폰 주소로 둔다. 앱을 닫고 내려앉는 곳이 폰 홈 화면이 되게
  // (앱·대화방이 쌓는 뒤로 가기 칸이 이 주소를 이어받고, 그 칸의 주소는 아래에서 다시 적는다)
  useState(() => {
    if (link.app || link.chat) showInAddress(phoneHref(phoneId));
  });
  // 폰 밖 메뉴에서 "폰 설정 열기"로 왔거나, 폰 설정에서 배경·페어·앱 설정에 다녀왔으면 그 앱이 바로 열린다.
  // 바로가기 주소로 왔으면 폰 설정 열기처럼 잠금화면은 건너뛴다 (잠금 암호는 묻는다)
  const [opened] = useState<OpenApp | null>(() =>
    fromChat ? null : (takeOpenApp(phoneId) ?? linkOpen(link)),
  );
  const [app, setApp] = useState<HomeAppId | CustomAppKey | null>(() =>
    fromChat ? "messenger" : reopenApp(opened?.app ?? null),
  );
  // 메신저에서 지금 연 대화방 (주소창에 적는다)
  const [room, setRoom] = useState<string | null>(startPair);
  // 처음 화면: 잠금화면을 건너뛸지 (core/phoneSettings entryMode)
  const [start] = useState(() => {
    const p = findPhone(data, phoneId);
    if (!p || !opened) return "lock" as const;
    return entryMode(opened, Date.now(), idleLockMs(settingsOf(p).autoLock), !!p.passcode);
  });
  // 폰 밖에서 연 앱이면, 앱을 닫을 때 그 화면(폰 목록·앱 설정)으로 바로 돌아간다
  const [returnTo] = useState(() => {
    rememberAppReturn(phoneId, opened?.returnTo);
    return opened?.returnTo;
  });
  const goneOut = useRef(false);
  const leaveToReturn = (steps: number) => {
    goneOut.current = true;
    rememberAppReturn(phoneId, undefined);
    history.go(-steps);
  };
  const [jump, setJump] = useState<AppContext["jump"]>(null);
  const phone = findPhone(data, phoneId);
  // 폰 목록 ↔ 폰 (시안 R1·R2): 카드 자리에서 커지며 들어오고, 그 자리로 줄어들며 나간다
  const screen = useRef<HTMLDivElement>(null);
  const [entering] = useState(takePhoneEnter);
  const [motion, setMotion] = useState<CSSProperties | null>(null);
  const [leaving, setLeaving] = useState(false);
  // 움직이는 동안 폰 뒤에 깔아 두는 폰 목록 (시안 M4): 들어갈 땐 비켜나고, 나올 땐 돌아온다
  const [behind, setBehind] = useState<"depart" | "arrive" | null>(entering ? "depart" : null);
  useCardEnter(screen, entering, () => setBehind(null));
  // 앱이 열려 있으면 뒤로 가기 = 앱 닫기. 폰 밖에서 연 앱이면 한 번 더 뒤로 가서 그 화면으로
  useBackLayer(app !== null, () => {
    setApp(null);
    setJump(null);
    setStartPair(null);
    if (returnTo && !goneOut.current) leaveToReturn(1);
  });
  // 연 앱·대화방을 주소창에 적는다. 그 주소를 복사하면 바로가기 링크가 된다
  // (뒤로 가기 칸을 쌓는 useBackLayer 뒤에 둬야 그 칸의 주소가 바뀐다)
  useEffect(() => {
    if (goneOut.current) return;
    const here = parseRoute(location.pathname, location.hash);
    if (here.name !== "phone" || here.phoneId !== phoneId) return;
    showInAddress(
      app === "messenger" && room
        ? phoneChatHref(phoneId, room)
        : app
          ? phoneAppHref(phoneId, app)
          : phoneHref(phoneId),
    );
  }, [app, room, phoneId]);

  if (!phone) {
    return (
      <main className="missing">
        <h1>폰을 찾을 수 없어요</h1>
        <a href={homeHref}>내 폰 목록으로</a>
      </main>
    );
  }

  const summary = summarizePhone(data, phone, now);
  // 꾸미기에서 고른 배경 (P-07): 홈 배경의 색 묶음이 폰 안 분위기와 포인트 색을 정한다
  const wall = wallpaperOf(phone);
  const prefs = settingsOf(phone);
  const theme = phoneThemeOf(phone);
  const close = () => {
    // 폰 밖에서 연 앱: 홈 화면을 거치지 않고 열었던 곳으로 (뒤로 가기 두 칸 = 앱 칸 + 폰 칸)
    if (returnTo && app) return leaveToReturn(2);
    setApp(null);
    setJump(null);
    setStartPair(null);
  };
  const open = (next: HomeAppId | CustomAppKey) => {
    setJump(null);
    setApp(next);
  };
  const openDay = (roomId: RoomId, day: Timestamp) => {
    setJump({ roomId, day });
    setApp("messenger");
  };
  // 폰 목록으로 나가기: 폰 화면이 목록 가운데 카드 자리로 줄어든 뒤 목록으로 (시안 R1·R2)
  const exit = () => {
    if (leaving) return;
    // 폰 밖에서 연 앱: 폰 목록에서 왔으면 그 칸으로 되돌아가고, 앱 설정에서 왔으면 폰 목록으로 새로 간다
    if (returnTo && app) {
      if (returnTo === homeHref) return leaveToReturn(2);
      goneOut.current = true;
      rememberAppReturn(phoneId, undefined);
      return navigate(homeHref);
    }
    if (app) close();
    const el = screen.current;
    // 카드가 자리 잡는 480ms 뒤에도 옆 카드(200ms 늦게 420ms)가 다 돌아올 때까지 기다린다
    const ms = reduced() ? 180 : 620;
    setLeaving(true);
    setBehind("arrive");
    setMotion(el ? cardMotion(el, false, "out") : null);
    // 다음 순간에 목표 자리로 옮겨야 움직임이 보인다
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setMotion(el ? cardMotion(el, true, "out") : null)),
    );
    window.setTimeout(() => goBack(homeHref), ms);
  };
  const stageFade = behind === "depart" ? "in" : behind === "arrive" ? "out" : undefined;
  return (
    <>
      {behind && (
        <div className="phone-behind" inert aria-hidden="true">
          <PhonesScreen data={data} savePhone={savePhone} phase={behind} />
        </div>
      )}
      {/* 넓은 화면에서는 폰 크기로 가운데에 두고, 바깥은 그 폰 배경을 흐려서 깐다 */}
      <div
        className="phone-stage"
        data-fade={stageFade}
        data-kind={wall.outside.kind}
        style={
          {
            ...phoneColorVars(wall.outside.colors),
            "--stage-blur": `${blurPx(wall.blur)}px`,
          } as CSSProperties
        }
      >
        {stageFade && <div className="phone-stage-bg" />}
        {wall.outside.kind === "photo" && (
          <div className="phone-stage-photo">
            {/* 흐림이 약하면 작은 그림은 깨져 보여서 원본으로 (시안 K4) */}
            <Wallpaper look={wall.outside} small={wall.blur >= 30} />
          </div>
        )}
        <ExitPill onExit={exit} />
        <div className="phone-stage-screen" ref={screen} style={motion ?? undefined}>
          <PhoneFrame
            onExit={exit}
            arrive={entering}
            start={start}
            colors={wall.home.colors}
            looks={{ lock: wall.lock, home: wall.home }}
            idleLockMs={idleLockMs(prefs.autoLock)}
            theme={{ vars: themeVars(theme), iconFill: theme.fill }}
            lock={(unlock) => (
              <LockScreen summary={summary} now={now} battery={battery} onUnlock={unlock} />
            )}
            pad={
              phone.passcode
                ? (done, cancel, active) => (
                    <PasscodeEntry
                      passcode={phone.passcode}
                      now={now}
                      battery={battery}
                      active={active}
                      onDone={done}
                      onCancel={cancel}
                    />
                  )
                : undefined
            }
            home={<HomeScreen summary={summary} now={now} battery={battery} onOpen={open} />}
            overlay={
              app &&
              (app in PHONE_APPS ? (
                PHONE_APPS[app as HomeAppId]({
                  phone,
                  now,
                  battery,
                  close,
                  savePhone,
                  startPair,
                  jump,
                  openDay,
                  onRoom: setRoom,
                })
              ) : (
                <Custom
                  key={app}
                  appKey={app}
                  phone={phone}
                  now={now}
                  battery={battery}
                  close={close}
                />
              ))
            }
            onOverlayHome={close}
            banner={
              <>
                <FirstTalk phoneId={phone.id} />
                {/* 비용 한도 80%·100% 배너 (시안 C1) */}
                <SpendBanner />
                <NewMessageBanner
                  on={prefs.banner}
                  sound={prefs.sound}
                  onOpen={(roomId) => {
                    setJump({ roomId });
                    setApp("messenger");
                  }}
                />
              </>
            }
          />
        </div>
      </div>
    </>
  );
}

/**
 * 폰 화면(.phone-stage-screen)을 목록 가운데 카드 자리에 겹치는 모양 (시안 R1·M4).
 * toCard = false면 화면 자리, true면 카드 자리. way: 들어가기(스프링 560ms, 60ms 늦게) ·
 * 나오기(스프링 480ms). 그림자는 카드일 때만. 움직임 줄이기면 투명도만.
 */
function cardMotion(el: HTMLElement, toCard: boolean, way: "in" | "out"): CSSProperties {
  const still = reduced();
  const t =
    way === "in"
      ? "var(--mo-phone-in) var(--ease-spring) 60ms"
      : "var(--mo-phone-out) var(--ease-spring)";
  const shadow = way === "in" ? "var(--mo-phone-in) ease 60ms" : "var(--mo-phone-out) ease";
  const base: CSSProperties = {
    overflow: "hidden",
    transition: still
      ? "opacity var(--mo-reduced) ease"
      : `transform ${t}, border-radius ${t}, clip-path ${t}, box-shadow ${shadow}`,
  };
  if (still) return toCard ? { ...base, opacity: 0 } : { ...base, opacity: 1 };
  // 움직이는 중이어도 원래 자리로 잰다 (getBoundingClientRect는 지금 줄어든 크기를 준다)
  const box = {
    left: el.offsetLeft,
    top: el.offsetTop,
    width: el.offsetWidth,
    height: el.offsetHeight,
  };
  const card = phoneCardRect(window.innerWidth, window.innerHeight);
  if (!box.width || !box.height) return toCard ? base : { ...base, transform: "none", opacity: 1 };
  // 낮고 넓은 창에서는 폰 화면이 카드와 비율이 달라서, 카드를 덮을 만큼 줄인 뒤 남는 쪽을 잘라 낸다.
  // (가로로만 맞추면 납작한 알약 모양이 된다)
  const s = Math.max(card.width / box.width, card.height / box.height);
  const dx = card.left + card.width / 2 - (box.left + box.width / 2);
  const dy = card.top + card.height / 2 - (box.top + box.height / 2);
  const ix = (box.width * s - card.width) / 2 / s;
  const iy = (box.height * s - card.height) / 2 / s;
  const crop = ix > 2 || iy > 2;
  if (!toCard)
    return {
      ...base,
      transform: "none",
      opacity: 1,
      boxShadow: "0 0 0 transparent",
      // 잘라 낼 때만: 시작 모양도 같은 꼴(inset)이어야 줄어드는 동안 이어서 잘린다
      ...(crop ? { clipPath: `inset(0px 0px round 0px)` } : {}),
    };
  return {
    ...base,
    transform: `translate(${dx}px, ${dy}px) scale(${s})`,
    borderRadius: `${card.radius / s}px`,
    ...(crop
      ? { clipPath: `inset(${iy}px ${ix}px round ${card.radius / s}px)` }
      : { boxShadow: `0 ${28 / s}px ${70 / s}px var(--shadow)` }),
  };
}

const ENTER_KEYS = [
  "transition",
  "transform",
  "opacity",
  "overflow",
  "border-radius",
  "box-shadow",
  "clip-path",
];

/** 목록에서 카드를 눌러 들어왔으면, 카드 자리에서 화면 크기로 커진다. 다 커지면 done */
function useCardEnter(screen: RefObject<HTMLDivElement | null>, on: boolean, done: () => void) {
  const start = useRef(on);
  const fn = useRef(done);
  fn.current = done;
  // 그리기 전에 카드 자리로 옮겨 두어야 큰 화면이 한 번 번쩍이지 않는다
  useLayoutEffect(() => {
    const el = screen.current;
    if (!start.current || !el) return;
    // 카드 자리에 둔 채 한 번 그린 뒤, 원래 자리로 풀어 준다
    const at = cardMotion(el, true, "in");
    el.style.transition = "none";
    Object.assign(el.style, {
      transform: at.transform ?? "",
      borderRadius: at.borderRadius ?? "",
      clipPath: at.clipPath ?? "",
      boxShadow: at.boxShadow ?? "",
      overflow: "hidden",
      opacity: reduced() ? "0" : "1",
    });
    void el.offsetWidth;
    const to = cardMotion(el, false, "in");
    el.style.transition = String(to.transition);
    el.style.transform = "none";
    el.style.opacity = "1";
    el.style.borderRadius = "";
    if (at.clipPath) el.style.clipPath = "inset(0px 0px round 0px)";
    el.style.boxShadow = to.boxShadow ? String(to.boxShadow) : "";
    // 덮개(80ms + 360ms)와 폰(60ms + 560ms)이 모두 끝난 뒤 뒤에 깐 목록을 걷는다
    const t = window.setTimeout(
      () => {
        for (const k of ENTER_KEYS) el.style.removeProperty(k);
        fn.current();
      },
      reduced() ? 180 : 640,
    );
    return () => window.clearTimeout(t);
  }, [screen]);
}

/**
 * PC (시안 R2): 평소엔 안 보이고, 마우스를 움직이면 왼쪽 위에 "‹ 폰 목록" 알약이 나타났다가
 * 움직임이 멈추고 2초 뒤 사라진다. 터치에서는 뜨지 않는다.
 */
function ExitPill({ onExit }: { onExit: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let t = 0;
    // 터치 기기는 탭할 때도 마우스 움직임이 따라올 수 있어서, 정밀한 마우스가 있는 기기만
    const mouse = matchMedia("(hover: hover) and (pointer: fine)");
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !mouse.matches) return;
      setShown(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setShown(false), 2000);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.clearTimeout(t);
    };
  }, []);
  return (
    <button
      type="button"
      className="exit-pill glass-button"
      data-show={shown || undefined}
      onClick={onExit}
      title="폰 목록으로 (Esc)"
    >
      <Icon name="chevronLeft" size={16} stroke={2.2} />폰 목록
    </button>
  );
}

/** 다시 열 앱 이름이 홈 화면 앱이나 있는 내 앱이면 그대로, 아니면 없음 */
function reopenApp(name: string | null): HomeAppId | CustomAppKey | null {
  if (!name) return null;
  if (name in PHONE_APPS) return name as HomeAppId;
  return isCustomKey(name) && findCustomApp(name) ? name : null;
}

/** 바로가기 주소(`/p/<폰>/<앱>/`, `/p/<폰>/chat/<페어>/`)로 들어왔으면 폰 밖에서 연 것처럼 */
function linkOpen(link: { app?: string; chat?: string }): OpenApp | null {
  const app = link.chat ? "messenger" : reopenApp(link.app ?? null);
  return app ? { app, how: "enter", at: Date.now() } : null;
}

/** 내 앱 열기 (src/custom-apps). 폴더가 지워졌으면 아무것도 안 띄운다 */
function Custom({
  appKey,
  ...rest
}: {
  appKey: string;
  phone: Phone;
  now: number;
  battery: number | null;
  close: () => void;
}) {
  const app = findCustomApp(appKey);
  return app ? <CustomAppScreen app={app} {...rest} /> : null;
}
