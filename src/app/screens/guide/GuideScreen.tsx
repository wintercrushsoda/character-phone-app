import { updateGuide } from "@app/guide";
import { homeHref, navigate, openChatNext, phoneHref } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import {
  barTones,
  canGoNext,
  type GuideState,
  goBackStep,
  goNext,
  goToStep,
  skipStep,
  type WorkStep,
} from "@core/guide";
import { useEffect, useRef } from "react";
import { NO_PHONE_TINT } from "../profiles";
import { GUIDE_COPY as C } from "./copy";
import { StepCharacter, StepDone, StepHome, StepKey, StepTalk } from "./parts";
import { useGuideView } from "./useGuideView";

/**
 * 처음 쓰는 사람 길잡이 (시안 W1 모바일 · W2 PC).
 * 한 화면에 한 가지씩: ① AI 키 → ② 첫 캐릭터 → ③ 먼저 톡 → ④ 알림·홈 화면 → ⑤ 준비 끝.
 * 내 서버는 설치 비밀번호(E1) 다음, 바로 쓰기는 처음 열 때 온다. "나중에"로 닫으면 폰 관리에 이어서 하기 알약.
 */
export function GuideScreen() {
  const v = useGuideView();
  const head = useRef<HTMLHeadingElement>(null);
  const step = v?.guide.step;

  // 단계가 바뀌면 제목으로 초점을 옮겨 화면 읽기 프로그램이 새 단계를 읽게 한다
  useEffect(() => {
    if (step) head.current?.focus({ preventScroll: true });
  }, [step]);

  if (!v) return null;
  const { guide, done } = v;
  const s = guide.step;
  const [title, sub] = C.steps[s];
  const lead = s === 2 && done[2] ? C.charReady : typeof sub === "function" ? sub(v.name) : sub;
  const ok = canGoNext(s, done);
  const set = (fn: (g: GuideState) => GuideState) => updateGuide(fn);

  const later = () => {
    set((g) => ({ ...g, status: "closed" }));
    navigate(homeHref, { replace: true });
  };

  const finish = () => {
    set((g) => ({ ...g, status: "finished" }));
    if (v.pair && v.phone) {
      openChatNext(v.phone.id, v.pair.id);
      navigate(phoneHref(v.phone.id), { replace: true });
    } else navigate(homeHref, { replace: true });
  };

  const next = () => {
    if (!ok) return;
    if (s === 5) return finish();
    set(goNext);
  };

  return (
    <main className="st gd" style={phoneColorVars(v.phone?.colors ?? NO_PHONE_TINT)}>
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="gd-frame">
        <header className="gd-top">
          <button
            type="button"
            className="st-back glass-button tap gd-prev"
            aria-label={C.prev}
            data-hidden={s === 1 || s === 5}
            tabIndex={s === 1 || s === 5 ? -1 : 0}
            onClick={() => set(goBackStep)}
          >
            <Icon name="chevronLeft" size={20} stroke={1.8} />
          </button>
          <div
            className="gd-bars"
            role="progressbar"
            aria-label={C.progress(s)}
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuenow={s}
          >
            {barTones(guide).map((tone, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 다섯 칸은 늘 같은 자리
              <span key={i} className="gd-bar" data-tone={tone} />
            ))}
          </div>
          <button
            type="button"
            className="gd-later tap"
            data-hidden={s === 5}
            tabIndex={s === 5 ? -1 : 0}
            onClick={later}
          >
            {C.later}
          </button>
        </header>

        <div className="gd-scroll">
          <div className="gd-body" key={s}>
            <p className="gd-tag">{C.stepOf(s)}</p>
            <h1 className="st-title gd-title" ref={head} tabIndex={-1}>
              {title}
            </h1>
            <p className="st-lead">{lead}</p>
            {s === 1 && <StepKey />}
            {s === 2 && <StepCharacter view={v} />}
            {s === 3 && <StepTalk view={v} />}
            {s === 4 && <StepHome view={v} />}
            {s === 5 && <StepDone view={v} onGo={(n: WorkStep) => set((g) => goToStep(g, n))} />}
          </div>
        </div>

        <div className="gd-actions">
          <button type="button" className="st-primary tap" aria-disabled={!ok} onClick={next}>
            {s === 5 ? C.start(v.pair ? v.name : "") : s === 4 ? C.allDone : C.next}
          </button>
          <button
            type="button"
            className="st-later tap"
            data-hidden={s === 5}
            tabIndex={s === 5 ? -1 : 0}
            onClick={() => set(skipStep)}
          >
            {C.skip}
          </button>
        </div>
      </div>
    </main>
  );
}
