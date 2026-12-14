import { describe, expect, it } from "vitest";
import {
  CALC_START,
  type CalcKey,
  clearLabel,
  expression,
  press,
  prettyNumber,
  showNumber,
} from "./calc";

const run = (keys: CalcKey[]) => keys.reduce(press, CALC_START);

describe("계산기", () => {
  it("더하기와 = , 지난 식이 위에 남는다", () => {
    const s = run(["1", "2", "+", "3", "="]);
    expect(s.cur).toBe("15");
    expect(expression(s)).toBe("12 + 3 =");
  });
  it("셈을 이어 누르면 앞 셈부터 계산한다", () => {
    expect(run(["2", "+", "3", "×", "4", "="]).cur).toBe("20");
  });
  it("소수 오차를 지운다", () => {
    expect(run(["0", ".", "1", "+", "0", ".", "2", "="]).cur).toBe("0.3");
  });
  it("0으로 나누면 오류, 다음 숫자로 다시 시작", () => {
    const s = run(["5", "÷", "0", "="]);
    expect(s.cur).toBe("오류");
    expect(press(s, "7").cur).toBe("7");
  });
  it("C는 지금 숫자만, 한 번 더 누르면 모두", () => {
    const s = run(["9", "+", "4"]);
    expect(clearLabel(s)).toBe("C");
    const c = press(s, "AC");
    expect(c.cur).toBe("0");
    expect(c.op).toBe("+");
    expect(press(c, "AC")).toEqual(CALC_START);
  });
  it("부호·퍼센트·자릿수 한도·쉼표", () => {
    expect(run(["5", "±"]).cur).toBe("-5");
    expect(run(["5", "0", "%"]).cur).toBe("0.5");
    expect(run(["1", "2", "3", "4", "5", "6", "7", "8", "9", "1"]).cur).toBe("123456789");
    expect(prettyNumber("-1234567.5")).toBe("-1,234,567.5");
  });
});

describe("showNumber: 화면에 들어가는 길이", () => {
  it("9자리까지만 보여 준다", () => {
    expect(showNumber(1 / 3)).toBe("0.33333333");
    expect(showNumber(2 / 3)).toBe("0.66666667");
    expect(showNumber(123456.789123)).toBe("123456.789");
    expect(showNumber(100)).toBe("100");
    expect(showNumber(-0.5)).toBe("-0.5");
  });
  it("10자리가 넘거나 아주 작으면 지수 꼴", () => {
    expect(showNumber(999999999 * 999)).toBe("9.99e11");
    expect(showNumber(1e-9)).toBe("1e-9");
    expect(showNumber(123456789)).toBe("123456789");
  });
});

describe("키보드 Backspace", () => {
  it("마지막 자리만 지우고, 다 지우면 0. 계산 결과는 그대로", () => {
    expect(run(["1", "2", "3", "⌫"]).cur).toBe("12");
    expect(run(["5", "⌫"]).cur).toBe("0");
    expect(run(["5", "±", "⌫"]).cur).toBe("0");
    expect(run(["0", ".", "5", "⌫"]).cur).toBe("0.");
    expect(run(["2", "+", "3", "=", "⌫"]).cur).toBe("5");
  });
});
