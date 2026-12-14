import { Icon } from "@app/ui";
import { useRef, useState } from "react";
import { COPY } from "../copy";

/** 입력 줄: 사진(C-07) · 글 · 보내기. 답장 받는 중에는 보내기 자리가 멈추기(C-10)가 된다 */
export function Composer({
  busy,
  onSend,
  onStop,
  onPhoto,
}: {
  busy: boolean;
  /** 보냈으면 true (입력칸을 비운다) */
  onSend: (text: string) => boolean;
  onStop: () => void;
  onPhoto: () => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const send = () => {
    if (!onSend(text)) return;
    setText("");
    // 보내기 버튼이 사라져도 이어서 칠 수 있게 입력칸에 초점을 둔다
    input.current?.focus();
  };
  return (
    <div className="ms-composer">
      <button
        type="button"
        className="ms-round glass-button tap"
        aria-label={COPY.sendPhoto}
        onClick={onPhoto}
      >
        <Icon name="plus" size={22} stroke={1.8} />
      </button>
      <div className="ms-field glass-dock">
        <input
          ref={input}
          aria-label={COPY.placeholder}
          placeholder={COPY.placeholder}
          value={text}
          enterKeyHint="send"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        />
        {busy ? (
          <button type="button" className="ms-send tap" aria-label={COPY.stop} onClick={onStop}>
            <span className="ms-stop" />
          </button>
        ) : (
          text.trim() && (
            <button type="button" className="ms-send tap" aria-label={COPY.send} onClick={send}>
              <Icon name="arrowUp" size={20} stroke={2.2} />
            </button>
          )
        )}
      </div>
    </div>
  );
}
