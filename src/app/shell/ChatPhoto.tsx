import type { ChatPhotoView } from "@core/themes";
import { photoBlurPx } from "@core/themes";
import type { Phone } from "@core/types";
import { lookOf, photoWallKey, wallpaperOf } from "@core/wallpaper";
import { Wallpaper } from "./Wallpaper";

/**
 * 채팅방 배경 사진 (시안 M4). 대화방과 채팅방 테마 미리 보기가 같이 쓴다.
 * 폰 홈 배경화면 그대로 또는 이 폰 사진첩의 사진을 꽉 채워 깔고, 흐림·어둡게를 덮는다.
 * 감싼 쪽이 isolation: isolate여야 한다 (z-index: -1로 그 바탕 바로 위에 깔린다).
 */
export function ChatPhoto({
  phone,
  photo,
  small = false,
}: {
  phone: Pick<Phone, "id" | "colors" | "wallpaper">;
  photo: ChatPhotoView;
  small?: boolean;
}) {
  const look =
    photo.from === "wall"
      ? wallpaperOf(phone).home
      : lookOf(photoWallKey(photo.id ?? ""), phone.colors, phone.id);
  const blur = photoBlurPx(photo.blur);
  return (
    <div className="chat-photo" aria-hidden="true">
      <div className="chat-photo-img" style={blur ? { filter: `blur(${blur}px)` } : undefined}>
        <Wallpaper look={look} small={small} />
      </div>
      <div
        className="chat-photo-dim"
        style={{ background: `rgba(10, 8, 12, ${photo.dim / 100})` }}
      />
    </div>
  );
}
