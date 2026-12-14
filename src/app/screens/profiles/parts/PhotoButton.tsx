import { Icon } from "@app/ui";
import type { PhoneColors } from "@core/types";
import { COPY } from "../copy";
import { Face } from "./Face";

/** 화면 위쪽의 큰 사진. 누르면 사진 서랍이 열린다 */
export function PhotoButton({
  name,
  colors,
  photo,
  onPick,
}: {
  name: string;
  colors: PhoneColors;
  /** 프로필 사진 번호 (시안 H4) */
  photo: string | null;
  onPick: () => void;
}) {
  return (
    <div className="pf-photo-wrap">
      <button
        type="button"
        className="pf-photo pf-press"
        aria-label={COPY.photo.change}
        onClick={onPick}
      >
        {name.trim() || photo ? (
          <Face name={name.trim()} colors={colors} size={104} radius={34} photo={photo} />
        ) : (
          // 이름을 적기 전에는 사람 모양
          <span className="pf-photo-empty glass-widget" aria-hidden="true">
            <Icon name="person" size={40} stroke={1.6} />
          </span>
        )}
        <span className="pf-badge" aria-hidden="true">
          <Icon name="camera" size={17} stroke={1.9} />
        </span>
      </button>
    </div>
  );
}
