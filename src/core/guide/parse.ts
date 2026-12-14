import {
  FRESH_GUIDE,
  type GuideState,
  type GuideStatus,
  type GuideStep,
  type WorkStep,
} from "./guide";

const STATUSES: readonly GuideStatus[] = ["never", "open", "closed", "dismissed", "finished"];
const isStep = (v: unknown): v is GuideStep => v === 1 || v === 2 || v === 3 || v === 4 || v === 5;

/** 저장해 둔 길잡이 값을 믿지 않고 읽는다. 망가졌으면 처음 값 */
export function parseGuide(v: unknown): GuideState {
  if (!v || typeof v !== "object") return FRESH_GUIDE;
  const o = v as Record<string, unknown>;
  const status = STATUSES.includes(o.status as GuideStatus) ? (o.status as GuideStatus) : "never";
  const skipped = Array.isArray(o.skipped)
    ? o.skipped.filter((n): n is WorkStep => isStep(n) && n !== 5)
    : [];
  const p = o.pair as Record<string, unknown> | null | undefined;
  const pair =
    p && typeof p === "object" && typeof p.pairId === "string"
      ? {
          pairId: p.pairId,
          how: p.how === "file" ? ("file" as const) : ("manual" as const),
          storyLines: typeof p.storyLines === "number" ? p.storyLines : 0,
        }
      : null;
  return {
    status,
    step: isStep(o.step) ? o.step : 1,
    skipped: [...new Set(skipped)],
    pair,
    talkSet: o.talkSet === true,
    homeSaid: o.homeSaid === true,
    redoChar: o.redoChar === true,
  };
}
