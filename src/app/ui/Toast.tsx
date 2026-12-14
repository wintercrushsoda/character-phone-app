import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";
import "./toast.css";

const ToastContext = createContext<(text: string) => void>(() => {});

/** 화면 아래쪽에 잠깐 떴다 사라지는 한 줄 안내 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((t: string) => {
    clearTimeout(timer.current);
    setText(t);
    setOpen(true);
    timer.current = setTimeout(() => setOpen(false), 1800);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div className="toast glass-dark" data-open={open} role="status" aria-live="polite">
        {text}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/** 아직 만들지 않은 기능을 눌렀을 때 */
export const NOT_YET = "아직 준비 중이에요";
