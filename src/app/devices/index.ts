export type { Failure, Result } from "./api";
export {
  answerJoin,
  checkJoin,
  joinStatus,
  listDevices,
  register,
  removeDevice,
  requestJoin,
  setPassword,
  startJoin,
} from "./api";
export { qrPath } from "./qr";
export {
  getCurrentSession,
  onSessionChange,
  refreshSession,
  signedOut,
  useSession,
  whenRegistered,
} from "./session";

/** ② 내 서버로 빌드했는지. ① 바로 쓰기(`--mode quick`)에서는 기기 화면이 아예 없다 */
export const DEVICES_ENABLED = import.meta.env.MODE !== "quick";
