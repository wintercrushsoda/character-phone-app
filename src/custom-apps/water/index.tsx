import { type CustomApp, useAppMemory } from "@app/customApps";
import "./water.css";

/**
 * 예시 앱: 물 마시기.
 * 오늘 마신 잔 수를 세고, 날이 바뀌면 0부터 다시 센다.
 * 새 앱을 만들 때 이 폴더를 통째로 복사해서 이름을 바꿔 쓰면 된다.
 */
const GOAL = 8;

const app: CustomApp = {
  name: "물 마시기",
  icon: "water",
  App: ({ phone, now }) => {
    const today = new Date(now).toDateString();
    const [log, setLog] = useAppMemory(phone.id, "water", "today", { day: today, cups: 0 });
    const cups = log.day === today ? log.cups : 0;
    const drink = () => setLog({ day: today, cups: Math.min(cups + 1, 20) });
    const reset = () => setLog({ day: today, cups: 0 });

    return (
      <div className="water">
        <p className="water-count">
          <span className="num">{cups}</span>
          <span className="water-goal"> / {GOAL}잔</span>
        </p>
        <p className="water-say">{cups >= GOAL ? "오늘 목표를 채웠어요" : "오늘 마신 물"}</p>

        <div className="water-cups" aria-hidden="true">
          {Array.from({ length: GOAL }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 잔 칸은 순서만 있고 바뀌지 않는다
            <span key={i} className="water-cup" data-on={i < cups} />
          ))}
        </div>

        <button type="button" className="water-add tap" onClick={drink}>
          한 잔 마셨어요
        </button>
        {cups > 0 && (
          <button type="button" className="water-reset" onClick={reset}>
            처음부터
          </button>
        )}
      </div>
    );
  },
};

export default app;
