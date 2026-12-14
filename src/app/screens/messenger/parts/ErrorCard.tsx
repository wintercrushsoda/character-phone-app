import type { AiErrorKind } from "@core/ai";
import { AI_ERROR, RETRY } from "../copy";

/**
 * 답장을 받지 못했을 때 대화 사이에 뜨는 안내 카드 (A-06, 시안 G3).
 * 말풍선이 아니라서 저장하지 않는다. 옆 버튼은 오류 종류에 따라 AI 설정·한도 확인.
 */
export function ErrorCard({
  kind,
  onSub,
  onRetry,
}: {
  kind: AiErrorKind;
  onSub: () => void;
  onRetry: () => void;
}) {
  const e = AI_ERROR[kind];
  return (
    <div className="ms-error glass-dark" role="alert">
      <div className="ms-error-top">
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ms-error-icon"
        >
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5v5.5M12 16.2v.3" />
        </svg>
        <span className="ms-error-text">
          <span className="ms-error-title">{e.title}</span>
          <span className="ms-error-body">{e.body}</span>
        </span>
      </div>
      <div className="ms-error-actions">
        {e.sub && (
          <button type="button" className="ms-error-sub tap" onClick={onSub}>
            {e.sub}
          </button>
        )}
        <button type="button" className="ms-error-retry tap" onClick={onRetry}>
          {RETRY}
        </button>
      </div>
    </div>
  );
}
