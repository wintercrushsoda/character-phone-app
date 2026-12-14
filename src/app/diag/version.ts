/**
 * 이 화면의 버전. 빌드할 때 vite.config.ts가 git 커밋 앞 7글자와 날짜를 넣는다.
 * 테스트·개발처럼 값이 없으면 "dev".
 */
declare const __APP_VERSION__: string | undefined;
declare const __APP_BUILT_AT__: string | undefined;

export const APP_VERSION: string =
  typeof __APP_VERSION__ === "string" && __APP_VERSION__ ? __APP_VERSION__ : "dev";
export const APP_BUILT_AT: string = typeof __APP_BUILT_AT__ === "string" ? __APP_BUILT_AT__ : "";
