import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export function useUrlFilters() {
  const [params, setParams] = useSearchParams();

  const patch = useCallback(
    (updates: Record<string, string | number | null | undefined>, defaults: Record<string, string | number> = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(updates)) {
            const str = value == null ? "" : String(value);
            const def = defaults[key] == null ? "" : String(defaults[key]);
            if (str === "" || str === def) next.delete(key);
            else next.set(key, str);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const get = (key: string, fallback = "") => params.get(key) ?? fallback;

  const getNumber = (key: string, fallback: number) => {
    const raw = params.get(key);
    if (raw === null || raw === "") return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };

  return { params, get, getNumber, patch };
}

export function canGoBack(): boolean {
  const state = window.history.state as { idx?: unknown } | null;
  return typeof state?.idx === "number" && state.idx > 0;
}
