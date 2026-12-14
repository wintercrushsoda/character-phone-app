import { StatusBar } from "@app/shell";
import { useAccountData } from "@app/state";
import { Icon } from "@app/ui";
import { dayRooms, monthOf, phoneTalk, shiftMonth } from "@core/calendar";
import { startOfDay } from "@core/summary";
import type { Phone, RoomId, Timestamp } from "@core/types";
import { useMemo, useState } from "react";
import "./calendar.css";

const WEEK = ["월", "화", "수", "목", "금", "토", "일"];
const roomName = (title: string) => title || "기본 대화방";

/**
 * 달력 (X-04, 시안 X3). 날마다 이 폰에서 주고받은 메시지 수.
 * 많이 얘기한 날일수록 칸이 진하다. 날을 고르면 대화방별 수와 "그날 대화 보기".
 */
export function CalendarApp({
  phone,
  now,
  battery,
  onOpenDay,
}: {
  phone: Phone;
  now: number;
  battery: number | null;
  /** 그날 대화 보기: 메신저의 그 대화방, 그날로 */
  onOpenDay: (roomId: RoomId, day: Timestamp) => void;
}) {
  const data = useAccountData();
  const today = startOfDay(now);
  const [picked, setPicked] = useState<Timestamp>(today);
  const [month, setMonth] = useState(() => monthOf(now));
  const talk = useMemo(() => (data ? phoneTalk(data, phone) : null), [data, phone]);
  if (!data || !talk) return null;

  const thisMonth = monthOf(now);
  const firstMonth = monthOf(talk.first ?? now);
  const key = (m: { year: number; month: number }) => m.year * 12 + m.month;
  const canPrev = key(month) > key(firstMonth);
  const canNext = key(month) < key(thisMonth);
  const go = (by: number) => {
    const next = shiftMonth(month, by);
    setMonth(next);
    // 그 달로 넘기면 이번 달은 오늘, 지난달은 마지막 날을 고른다
    setPicked(
      key(next) === key(thisMonth) ? today : (next.days[next.days.length - 1]?.at ?? today),
    );
  };

  const counts = month.days.map((c) => talk.byDay.get(c.at) ?? 0);
  const max = Math.max(1, ...counts);
  const sum = counts.reduce((a, b) => a + b, 0);

  const pickedN = talk.byDay.get(picked) ?? 0;
  const pickedDate = new Date(picked);
  const rooms = pickedN ? dayRooms(data, phone, talk, picked, roomName) : [];

  return (
    <div className="cal">
      <StatusBar now={now} battery={battery} />
      <div className="cal-body">
        <div className="cal-head">
          <span className="cal-titles">
            <h1 className="cal-title">{month.month}월</h1>
            <span className="cal-sum num">나눈 말 {sum}개</span>
          </span>
          <span className="cal-nav">
            <button
              type="button"
              className="cal-arrow glass-button tap"
              aria-label="이전 달"
              disabled={!canPrev}
              onClick={() => go(-1)}
            >
              <Icon name="chevronLeft" size={18} stroke={1.9} />
            </button>
            <button
              type="button"
              className="cal-arrow glass-button tap"
              aria-label="다음 달"
              disabled={!canNext}
              onClick={() => go(1)}
            >
              <Icon name="chevronRight" size={18} stroke={1.9} />
            </button>
          </span>
        </div>

        <div className="cal-card glass-widget">
          <div className="cal-week" aria-hidden="true">
            {WEEK.map((w, i) => (
              <span key={w} className="cal-wd" data-sun={i === 6 || undefined}>
                {w}
              </span>
            ))}
          </div>
          <div className="cal-grid">
            {month.days.map((c, i) => {
              const n = counts[i] ?? 0;
              const isToday = c.at === today;
              return (
                <button
                  key={c.at}
                  type="button"
                  className="cal-day tap"
                  style={{
                    gridColumnStart: c.day === 1 ? c.col + 1 : undefined,
                    // 많이 얘기한 날일수록 진하게 (8% ~ 40%)
                    background: n
                      ? `color-mix(in srgb, var(--p-soft) ${Math.round(8 + 32 * (n / max))}%, transparent)`
                      : undefined,
                  }}
                  aria-pressed={c.at === picked}
                  aria-label={`${month.month}월 ${c.day}일${isToday ? " 오늘" : ""}, 메시지 ${n}개`}
                  data-today={isToday || undefined}
                  data-future={c.at > today || undefined}
                  data-sun={c.col === 6 || undefined}
                  onClick={() => setPicked(c.at)}
                >
                  <span className="cal-num num">{c.day}</span>
                  <span className="cal-cnt num" aria-hidden="true">
                    {n || ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="cal-hint">
          날짜 아래 숫자는 그날 주고받은 메시지 수예요. 진할수록 많이 얘기한 날이에요.
        </p>

        <div className="cal-pick glass-widget" key={picked}>
          <div className="cal-pick-head">
            <span className="cal-pick-title">
              {pickedDate.getMonth() + 1}월 {pickedDate.getDate()}일{" "}
              {WEEK[(pickedDate.getDay() + 6) % 7]}요일{picked === today ? " · 오늘" : ""}
            </span>
            {pickedN > 0 && <span className="cal-pick-total num">나눈 말 {pickedN}개</span>}
          </div>
          {pickedN > 0 ? (
            <>
              <div className="cal-rooms">
                {rooms.map((r) => (
                  <span key={r.roomId} className="cal-room">
                    <span className="cal-room-name">{r.name}</span>
                    <span className="cal-bar" aria-hidden="true">
                      <span style={{ width: `${Math.round((r.count / pickedN) * 100)}%` }} />
                    </span>
                    <span className="cal-room-n num">{r.count}</span>
                  </span>
                ))}
              </div>
              {rooms[0] && (
                <button
                  type="button"
                  className="cal-open tap"
                  onClick={() => rooms[0] && onOpenDay(rooms[0].roomId, picked)}
                >
                  그날 대화 보기
                </button>
              )}
            </>
          ) : (
            <span className="cal-none">이날은 나눈 말이 없어요.</span>
          )}
        </div>
      </div>
    </div>
  );
}
