import { Icon } from "@app/ui";
import type { DeviceKind } from "@core/devices";

/** "이 기기" 카드: 기기 이름과 등록 상태 점 (시안 E1·E5) */
export function ThisDevice({
  label,
  name,
  kind,
  ok,
  state,
}: {
  label: string;
  name: string;
  kind: DeviceKind;
  ok: boolean;
  state: string;
}) {
  return (
    <div className="dv-me st-glass">
      <DeviceIcon kind={kind} className="dv-me-icon" />
      <span className="dv-me-text">
        <span className="dv-me-label">{label}</span>
        <span className="dv-me-name">{name}</span>
      </span>
      <span className="dv-me-state">
        <span className="dv-dot" data-ok={ok} aria-hidden="true" />
        {state}
      </span>
    </div>
  );
}

/** 폰이면 폰 모양, 컴퓨터면 모니터 모양 */
export function DeviceIcon({
  kind,
  className,
  size = 20,
}: {
  kind: DeviceKind;
  className: string;
  size?: number;
}) {
  return (
    <span className={className} aria-hidden="true">
      <Icon name={kind === "pc" ? "pc" : "device"} size={size} stroke={1.8} />
    </span>
  );
}
