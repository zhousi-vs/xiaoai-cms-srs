import { useEffect, useState } from "react";
import { subscribe } from "./api";

export function useDb<T>(loader: () => Promise<T>, deps: unknown[] = []): { loading: boolean; error: string; data: T | null; reload: () => void } {
  const [state, setState] = useState<{ loading: boolean; error: string; data: T | null }>({ loading: true, error: "", data: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let stop = false;
    setState((prev) => ({ ...prev, loading: prev.data == null, error: "" }));
    loader()
      .then((data) => {
        if (!stop) setState({ loading: false, error: "", data });
      })
      .catch((err: unknown) => {
        if (!stop) setState({ loading: false, error: err instanceof Error ? err.message : "读取失败", data: null });
      });
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);
  useEffect(() => subscribe(() => setTick((n) => n + 1)), []);
  return { ...state, reload: () => setTick((n) => n + 1) };
}
