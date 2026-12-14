import { useProfilePhoto } from "@app/photos";

/**
 * 캐릭터·나 사진 자리. 프로필 사진(시안 H4)이 있으면 맞춘 사진을, 없으면 이름 첫 글자를 폰 포인트 색 위에 쓴다.
 * 크기·모서리만 바꿔서 친구 목록, 대화방 머리, 말풍선 옆, 페어 목록에 같이 쓴다.
 */
export function Avatar({
  name,
  size,
  radius,
  className,
  photo,
}: {
  name: string;
  size: number;
  radius: number;
  className?: string;
  /** 프로필 사진 번호 (Character.photoId, Persona.photoId) */
  photo?: string | null;
}) {
  const url = useProfilePhoto(photo);
  return (
    <span
      className={`avatar${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      data-empty={url ? undefined : true}
      style={{ width: size, height: size, borderRadius: radius, fontSize: Math.round(size * 0.42) }}
    >
      {url ? <img className="avatar-photo" src={url} alt="" draggable={false} /> : name.slice(0, 1)}
    </span>
  );
}
