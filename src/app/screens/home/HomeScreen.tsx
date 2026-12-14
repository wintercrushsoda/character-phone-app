import { CUSTOM_APPS, CustomAppGlyph, type CustomAppKey, customKey } from "@app/customApps";
import { usePhotos, usePhotoUrl } from "@app/photos";
import { StatusBar } from "@app/shell";
import { appIconsOf, ICON_APPS } from "@core/phoneSettings";
import { newestFirst } from "@core/photos";
import { type PhoneSummary, weekday } from "@core/summary";
import { wallpaperOf } from "@core/wallpaper";
import { AppFace, faceProps } from "./AppGlyph";
import { useWallTone } from "./wallTone";
import "./home.css";

const HOME_ROW = ICON_APPS.filter((a) => a.place === "home");
const DOCK = ICON_APPS.filter((a) => a.place === "dock");

/** 홈 화면에서 열 수 있는 앱. 새 앱을 붙이면 여기에 이름을 더하고 routes.tsx의 PHONE_APPS에 한 줄 등록한다 */
export type HomeAppId =
  | "messenger"
  | "settings"
  | "calculator"
  | "clock"
  | "calendar"
  | "memo"
  | "photos";

/**
 * 홈 화면 (P-05). 상태바 → 위젯 2개(사진, 오늘 나눈 말) → 앱 아이콘 → 독.
 * 연결된 앱(HomeAppId)은 onOpen으로 연다.
 */
export function HomeScreen({
  summary,
  now,
  battery,
  onOpen,
}: {
  summary: PhoneSummary;
  now: number;
  battery: number | null;
  /** 앱 열기. 어떤 앱이 있는지는 HomeAppId에, 내 앱(src/custom-apps)은 "custom:폴더이름" */
  onOpen: (app: HomeAppId | CustomAppKey) => void;
}) {
  const day = new Date(now).getDate();
  const week = weekday(now);
  const phone = summary.phone;
  const icons = appIconsOf(phone);
  const tone = useWallTone(wallpaperOf(phone).home);

  return (
    <div className="home" data-wall={tone}>
      <StatusBar now={now} battery={battery} />

      {/* 위젯·아이콘·독이 한 4열 격자를 쓴다 (시안 E1) */}
      <div className="home-grid">
        <span className="home-widget">
          <PhotoWidget phoneId={summary.phone.id} onOpen={() => onOpen("photos")} />
          <span className="home-widget-name" aria-hidden="true">
            사진첩
          </span>
        </span>
        <span className="home-widget">
          <button
            type="button"
            className="home-today glass-widget tap"
            aria-label={`달력 위젯, 오늘 나눈 말 ${summary.todayCount}개`}
            onClick={() => onOpen("calendar")}
          >
            <span className="home-today-week">{week}</span>
            <span className="home-today-day num">{day}</span>
            <span className="home-today-label">오늘 나눈 말</span>
            <span className="home-today-count num">{summary.todayCount}개</span>
          </button>
          <span className="home-widget-name" aria-hidden="true">
            달력
          </span>
        </span>
        {HOME_ROW.map((app) => (
          <App
            key={app.id}
            label={app.name}
            app={app.id}
            raw={icons[app.id]}
            onClick={() => onOpen(app.id)}
          >
            <AppFace app={app.id} raw={icons[app.id]} phoneId={phone.id} now={now} />
          </App>
        ))}
        {/* 내 앱: 기본 앱 뒤 빈칸부터 차례로 */}
        {CUSTOM_APPS.map((app) => (
          <App
            key={app.id}
            label={app.name}
            app="custom"
            raw={undefined}
            onClick={() => onOpen(customKey(app.id))}
          >
            <CustomAppGlyph icon={app.icon} />
          </App>
        ))}
      </div>

      {/* 쪽 점: 지금 쪽만 흰색 */}
      <div className="home-dots" aria-hidden="true">
        <span data-on="true" />
        <span />
      </div>

      <nav className="home-dock glass-dock" aria-label="자주 쓰는 앱">
        {DOCK.map((app) => {
          const unread = app.id === "messenger" ? summary.unread : 0;
          return (
            <button
              key={app.id}
              type="button"
              className="home-icon app-face tap"
              data-app={app.id}
              {...faceProps(icons[app.id])}
              aria-label={unread ? `${app.name}, 안 읽은 메시지 ${unread}개` : app.name}
              onClick={() => onOpen(app.id)}
            >
              <AppFace app={app.id} raw={icons[app.id]} phoneId={phone.id} now={now} />
              {unread > 0 && <span className="home-badge num">{unread}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function App({
  label,
  app,
  raw,
  onClick,
  children,
}: {
  label: string;
  /** 기본 앱 이름, 내 앱이면 "custom" */
  app: string;
  /** 바꾼 아이콘 (L2): 사진·그림·글자. 없으면 기본 그림 */
  raw: string | undefined;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="home-app tap" onClick={onClick}>
      <span className="home-icon app-face" data-app={app} {...faceProps(raw)}>
        {children}
      </span>
      {label}
    </button>
  );
}

/** 사진 위젯 (P-05): 가장 최근 사진. 사진이 없으면 폰 색 풍경 */
function PhotoWidget({ phoneId, onOpen }: { phoneId: string; onOpen: () => void }) {
  const latest = newestFirst(usePhotos(phoneId) ?? [])[0];
  const url = usePhotoUrl(phoneId, latest?.id ?? null, "thumb");
  return (
    <button type="button" className="home-photo tap" aria-label="사진첩 위젯" onClick={onOpen}>
      {url ? (
        <img className="home-photo-img" src={url} alt="" draggable={false} />
      ) : (
        <span className="home-photo-hill" />
      )}
    </button>
  );
}
