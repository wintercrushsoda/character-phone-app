import { usePhotoUrl } from "@app/photos";
import { phoneColorVars } from "@app/theme";
import type { WallFit } from "@core/types";
import { fitStyle, type WallLook } from "@core/wallpaper";

/**
 * 배경화면 (P-07). 잠금·홈·썸네일·꾸미기 미리 보기가 같이 쓴다.
 * look이 없으면 둘레의 폰 색(--p-*)으로 물방울. 있으면 그 모양과 색 묶음으로 (시안 K1).
 * 내 사진 배경이면 사진을 꽉 채워 맞춘 자리(시안 K3)로 그린다. 미리 보기도 원본을 쓴다:
 * 작은 그림(긴 쪽 320px)은 세로 화면을 채우면 짧은 쪽이 늘어나 깨져 보인다.
 * small은 크게 흐려서 까는 바탕(바깥 배경)에만 쓴다. 흐리면 작은 그림으로도 같아 보이고 가볍다.
 */
export function Wallpaper({ look, small = false }: { look?: WallLook; small?: boolean }) {
  const kind = look?.kind ?? "blob";
  return (
    <div
      className="wallpaper"
      data-kind={kind}
      aria-hidden="true"
      style={look ? phoneColorVars(look.colors) : undefined}
    >
      {kind === "blob" && (
        <>
          <span className="wallpaper-blob wallpaper-blob--1" />
          <span className="wallpaper-blob wallpaper-blob--2" />
        </>
      )}
      {look?.photo && (
        <WallPhoto
          phoneId={look.photo.phoneId}
          id={look.photo.id}
          fit={look.photo.fit}
          small={small}
        />
      )}
    </div>
  );
}

function WallPhoto({
  phoneId,
  id,
  fit,
  small,
}: {
  phoneId: string;
  id: string;
  fit: WallFit;
  small: boolean;
}) {
  const url = usePhotoUrl(phoneId, id, small ? "thumb" : "full");
  return url ? (
    <img className="wallpaper-photo" src={url} alt="" draggable={false} style={fitStyle(fit)} />
  ) : null;
}
