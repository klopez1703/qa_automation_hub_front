import { useCallback, useEffect, useRef, useState } from "react";

export const PIPELINE_POLL_MS = 10000;

export function usePipelineQuery(load, { enabled = true, interval, stopWhen, revalidateOnFocus = false } = {}) {
  const [snapshot, setSnapshot] = useState(null);
  const refreshRequest = useRef(null);
  const current = enabled && snapshot?.load === load ? snapshot : null;

  useEffect(() => {
    if (!enabled) return;
    let timer;
    let request;

    async function read(force = false, discard = false) {
      clearTimeout(timer);
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      let finished = false;
      setSnapshot((previous) => ({
        load,
        data: !discard && previous?.load === load ? previous.data : null,
        problem: !discard && previous?.load === load ? previous.problem : null,
        loading: true,
      }));
      try {
        const result = await load(signal, force);
        if (signal.aborted) return;
        finished = stopWhen?.(result);
        setSnapshot({ load, data: result, problem: null, loading: false });
      } catch (failure) {
        if (!signal.aborted) {
          const detail = failure?.message?.trim();
          const status = failure?.status;
          finished = status === 403 || status === 404;
          setSnapshot((previous) => ({
            load,
            data: finished ? null : previous?.data ?? null,
            loading: false,
            problem: { message: detail && !detail.startsWith("<") ? detail : "No se pudo consultar el backend.", status },
          }));
        }
      } finally {
        if (!signal.aborted && interval && !finished) timer = setTimeout(read, interval);
      }
    }

    let focusFrame;
    function revalidate() {
      if (document.visibilityState !== "visible") return;
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => read());
    }

    refreshRequest.current = read;
    read();
    if (revalidateOnFocus) {
      window.addEventListener("focus", revalidate);
      document.addEventListener("visibilitychange", revalidate);
    }
    return () => {
      clearTimeout(timer);
      request?.abort();
      refreshRequest.current = null;
      if (revalidateOnFocus) {
        cancelAnimationFrame(focusFrame);
        window.removeEventListener("focus", revalidate);
        document.removeEventListener("visibilitychange", revalidate);
      }
    };
  }, [enabled, load, interval, stopWhen, revalidateOnFocus]);

  const refresh = useCallback(({ discard = false } = {}) => refreshRequest.current?.(true, discard), []);
  return {
    data: current?.data ?? null,
    error: current?.problem?.message ?? "",
    errorStatus: current?.problem?.status,
    loading: current?.loading ?? enabled,
    refresh,
  };
}
