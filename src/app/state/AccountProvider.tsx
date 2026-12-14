import { createAiReplySource, setBudgetSource, setUsageSink } from "@app/ai";
import { createBackend } from "@app/backend";
import type { ReplySource } from "@core/chat";
import type { AccountData } from "@core/types";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { type Actions, createActions } from "./actions";
import { type AccountStore, createAccountStore } from "./store";

interface AccountContextValue {
  store: AccountStore;
  actions: Actions;
  replies: ReplySource;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/**
 * 앱 전체가 같이 쓰는 데이터 통로. App.tsx에서 한 번 감싼다.
 * - 데이터 읽기: useAccountData()
 * - 데이터 바꾸기: useActions()
 * - 캐릭터 답장: useReplySource() — 기본은 AI(app/ai). 테스트에서는 replies로 예시 답장을 끼울 수 있다
 */
export function AccountProvider({
  children,
  replies,
}: {
  children: ReactNode;
  replies?: ReplySource;
}) {
  const [value] = useState<AccountContextValue>(() => {
    const store = createAccountStore(createBackend);
    const actions = createActions(store);
    return {
      store,
      actions,
      replies: replies ?? createAiReplySource({ saveRecap: actions.saveRecap }),
    };
  });
  useEffect(() => {
    void value.store.load();
    // AI를 부른 곳 어디서든 실제 사용량이 저장되게 한다
    setUsageSink(value.actions.recordUsage);
    setBudgetSource(() => value.store.getSnapshot());
    return () => {
      setUsageSink(null);
      setBudgetSource(null);
    };
  }, [value]);
  return <AccountContext value={value}>{children}</AccountContext>;
}

function useCtx(): AccountContextValue {
  const v = useContext(AccountContext);
  if (!v) throw new Error("AccountProvider 안에서만 쓸 수 있어요");
  return v;
}

/** 계정 데이터. 불러오는 동안은 null. 데이터가 바뀔 때만 다시 그려진다 */
export function useAccountData(): AccountData | null {
  const { store } = useCtx();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** 지금 이 순간의 데이터를 꺼내는 함수. 기다린 뒤(예: 답장 받기 전)처럼 그린 때와 다를 수 있을 때 쓴다 */
export function useReadAccount(): () => AccountData | null {
  return useCtx().store.getSnapshot;
}

export function useActions(): Actions {
  return useCtx().actions;
}

/** 백업 불러오기·내보내기에 쓰는 저장통 입구 (데이터 통째로 바꾸기, 저장 담당 종류) */
export function useBackupStore(): Pick<AccountStore, "replaceAll" | "kind" | "getSnapshot"> {
  return useCtx().store;
}

export function useReplySource(): ReplySource {
  return useCtx().replies;
}
