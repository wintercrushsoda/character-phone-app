import { useEffect, useState } from "react";

const read = () => ({ width: window.innerWidth, height: window.innerHeight });

/** 화면 크기. 창 크기가 바뀌면 다시 그린다. */
export function useViewport(): { width: number; height: number } {
  const [size, setSize] = useState(read);
  useEffect(() => {
    const on = () => setSize(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return size;
}
