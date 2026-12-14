import { saveAiKey, useAiKeys } from "@app/ai";
import { Icon } from "@app/ui";
import { type AiErrorKind, errorKindOf, maskKey, PROVIDERS, type ProviderId } from "@core/ai";
import { useState } from "react";
import { COPY } from "./copy";

type Check =
  | { state: "idle" }
  | { state: "checking"; key: string }
  | { state: "failed"; kind: AiErrorKind };

/**
 * AI 키 칸 하나 (A-05). 붙여넣으면 바로 연결을 확인하고, 맞으면 저장한다.
 * ① 바로 쓰기는 이 기기에, ② 내 서버는 서버에 저장한다 (`app/ai`의 saveAiKey가 정한다).
 * AI 설정(G1)과 첫 설정의 AI 키(E2)가 같이 쓴다. 회사를 바꾸면 key로 새로 그린다.
 */
export function KeyField({ provider: p }: { provider: ProviderId }) {
  const info = PROVIDERS[p];
  /** 저장된 키가 있는지·가린 모양. ② 내 서버면 서버에 있는 키 (A-08) */
  const saved = useAiKeys()[p];
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");

  /** 붙여넣은 키를 확인하고, 맞으면 저장한다 */
  const tryKey = async (raw: string) => {
    const k = raw.trim();
    if (!k || check.state === "checking") return;
    setTyping(false);
    setDraft("");
    setCheck({ state: "checking", key: k });
    try {
      await saveAiKey(p, k);
      setCheck({ state: "idle" });
    } catch (e) {
      setCheck({ state: "failed", kind: errorKindOf(e) });
    }
  };

  /** 붙여넣기: 클립보드를 바로 읽고, 브라우저가 막으면 입력칸을 연다 */
  const paste = async () => {
    if (typing) return void tryKey(draft);
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) return void tryKey(text);
    } catch {
      // 클립보드 읽기를 허락하지 않은 브라우저
    }
    setTyping(true);
  };

  const shownKey = check.state === "checking" ? maskKey(check.key) : saved.mask;

  return (
    <div className="st-key st-glass">
      <div className="st-key-row">
        {typing ? (
          <input
            className="st-key-input"
            type="password"
            aria-label={COPY.keyLabel(info.label)}
            placeholder={COPY.keyInput}
            autoComplete="off"
            spellCheck={false}
            // biome-ignore lint/a11y/noAutofocus: 붙여넣기를 누른 뒤에 바로 붙여넣을 수 있게 연다
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (!text.trim()) return;
              e.preventDefault();
              void tryKey(text);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") void tryKey(draft);
              if (e.key === "Escape") setTyping(false);
            }}
          />
        ) : (
          <span className="st-key-text">
            <span className="st-key-label">{COPY.keyLabel(info.label)}</span>
            <span className="st-key-value" data-empty={!shownKey}>
              {shownKey || COPY.keyEmpty}
            </span>
          </span>
        )}
        <button
          type="button"
          className="st-key-button tap"
          disabled={check.state === "checking"}
          onClick={() => void paste()}
        >
          {typing ? COPY.confirm : saved.set ? COPY.change : COPY.paste}
        </button>
      </div>
      <div className="st-status" role="status">
        {check.state === "checking" ? (
          <>
            <span className="st-spin" aria-hidden="true" />
            <span className="st-dim">{COPY.checking}</span>
          </>
        ) : check.state === "failed" ? (
          <>
            <span className="st-dot" data-bad="true" aria-hidden="true" />
            <span>{COPY.checkFailed(check.kind)}</span>
          </>
        ) : saved.set ? (
          <>
            <span className="st-dot" data-on="true" aria-hidden="true" />
            <span className="st-strong">{COPY.connected}</span>
          </>
        ) : null}
      </div>
      {!saved.set && check.state !== "checking" && (
        <a className="st-get" href={info.keyPageUrl} target="_blank" rel="noopener noreferrer">
          <Icon name="external" size={15} stroke={1.8} />
          {COPY.getKey[p]}
        </a>
      )}
    </div>
  );
}
