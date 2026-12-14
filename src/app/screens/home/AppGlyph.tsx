import { usePhotoUrl } from "@app/photos";
import { BubbleIcon, Icon } from "@app/ui";
import type { IconAppId } from "@core/phoneSettings";
import { weekday } from "@core/summary";

/** 앱마다 기본 아이콘 그림 (홈 화면과 폰 설정 > 앱 아이콘 미리 보기가 같이 쓴다) */
export function AppGlyph({ app, now, size = 30 }: { app: IconAppId; now: number; size?: number }) {
  switch (app) {
    case "calendar":
      return (
        <span className="home-cal" aria-hidden="true">
          <span className="home-cal-week">{weekday(now).slice(0, 1)}</span>
          <span className="home-cal-day num">{new Date(now).getDate()}</span>
        </span>
      );
    case "clock":
      return <Icon name="clock" size={size} />;
    case "calculator":
      return <Icon name="calculator" size={size} />;
    case "messenger":
      return <BubbleIcon size={size + 2} color="var(--p-c1)" />;
    case "photos":
      return <Icon name="photo" size={size} />;
    case "memo":
      return <Icon name="memo" size={size} />;
    case "settings":
      return <Icon name="sliders" size={size} />;
  }
}

/**
 * 앱 아이콘으로 고른 사진 (시안 L2). 가운데를 네모로 잘라 칸을 꽉 채운다.
 * 사진이 없거나(지웠거나) 아직 못 읽었으면 아무것도 그리지 않아 기본 그림이 보인다.
 */
export function IconPhoto({ phoneId, photoId }: { phoneId: string; photoId: string | undefined }) {
  const url = usePhotoUrl(phoneId, photoId ?? null, "thumb");
  return url ? <img className="home-icon-photo" src={url} alt="" draggable={false} /> : null;
}
