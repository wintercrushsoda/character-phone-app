import type { AccountObject, PhotoObject } from "@worker/objects";

/** Cloudflare가 서버에 넘겨주는 연결 목록. wrangler.jsonc와 같게 유지한다. */
export interface Env {
  /** 화면 파일(빌드 결과물)을 꺼내 주는 연결 */
  ASSETS: Fetcher;
  /** 계정 저장소 (기기 등록·연결) */
  ACCOUNT: DurableObjectNamespace<AccountObject>;
  /** 사진 저장소 (주인마다 하나: phone:<폰ID> · common) */
  PHOTOS: DurableObjectNamespace<PhotoObject>;
  /**
   * 대시보드에 넣는 설치 비밀번호 (비밀값, 없어도 된다).
   * 없으면 배포 뒤 30분 안에 앱 첫 화면에서 정한다. 있으면 앱에서 정한 값보다 앞선다.
   */
  INSTALL_PASSWORD?: string;
  /** 지금 버전의 번호와 배포 시각. 첫 비밀번호를 정할 수 있는 30분을 여기서 잰다 */
  CF_VERSION_METADATA?: WorkerVersionMetadata;
}
