import { modelToSend } from "@core/ai";
import { type LimitChoice, parseLimitChoice } from "@core/budget";
import { useSyncExternalStore } from "react";
import { SERVER_MODE } from "./mode";
import { getAiSettings } from "./settings";

/** 먼저 톡 하루 한도 (I-07). 이 기기에 두고, ② 내 서버면 서버에도 맡긴다 (서버가 지킨다) */
const LIMITS_KEY = "cp.firstTalk.limits.v1";

function readLimits(): LimitChoice {
  try {
    const raw = localStorage.getItem(LIMITS_KEY);
    return parseLimitChoice(raw ? JSON.parse(raw) : null);
  } catch {
    return parseLimitChoice(null);
  }
}

let limits: LimitChoice = readLimits();
const listeners = new Set<() => void>();

function keepLimits(next: LimitChoice) {
  limits = next;
  try {
    localStorage.setItem(LIMITS_KEY, JSON.stringify(next));
  } catch {
    // 저장 공간이 막힌 브라우저에서는 이번 실행 동안만 기억한다
  }
  for (const fn of listeners) fn();
}

export function getLimitChoice(): LimitChoice {
  return limits;
}

/** 설정 화면에서 한도를 바꾼다 */
export function setLimitChoice(next: LimitChoice) {
  keepLimits(next);
  void shareFirstTalkSettings();
}

export function useLimitChoice(): LimitChoice {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, getLimitChoice);
}

/** ② 내 서버: 다른 기기에서 바꾼 한도가 있으면 받아 온다 */
export async function loadServerLimits(): Promise<void> {
  if (!SERVER_MODE) return;
  try {
    const res = await fetch("/api/first-talk");
    if (!res.ok) return;
    const body = (await res.json()) as { limits?: unknown };
    if (body.limits) keepLimits(parseLimitChoice(body.limits));
  } catch {
    // 못 받으면 이 기기 값을 쓴다
  }
}

/** 마지막으로 서버에 알린 값 (같으면 다시 보내지 않는다) */
let lastSent = "";

/**
 * ② 내 서버: 먼저 톡을 서버가 만들 수 있게 AI 회사·모델·생각 깊이, 시간대, 하루 한도를 알려 둔다 (I-05·I-07).
 * 키는 보내지 않는다 (이미 서버에 잠겨 있다). ① 바로 쓰기에서는 아무것도 하지 않는다.
 */
export async function shareFirstTalkSettings(): Promise<void> {
  if (!SERVER_MODE) return;
  const s = getAiSettings();
  const model = modelToSend(s);
  if (!model) return;
  const body = JSON.stringify({
    provider: s.provider,
    model,
    depth: s.depth,
    offsetMin: -new Date().getTimezoneOffset(),
    limits,
  });
  if (body === lastSent) return;
  try {
    const res = await fetch("/api/first-talk", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body,
    });
    if (res.ok) lastSent = body;
  } catch {
    // 인터넷이 끊겼으면 다음에 폰을 열 때 다시 보낸다
  }
}
