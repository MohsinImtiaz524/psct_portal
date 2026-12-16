import { useCallback, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

let routeRevision = 0;
let observedPath: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getRevision() {
  return routeRevision;
}

export function observeRoute(pathname: string) {
  if (observedPath === pathname) return;
  if (observedPath !== null) {
    routeRevision += 1;
    listeners.forEach(listener => listener());
  }
  observedPath = pathname;
}

/** Local feedback state that returns to its initial value after route navigation. */
export function useRouteFeedbackState<T>(initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const revision = useSyncExternalStore(subscribe, getRevision, () => 0);
  const [entry, setEntry] = useState(() => ({ revision, value: initialValue }));
  const value = entry.revision === revision ? entry.value : initialValue;
  const setValue = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    setEntry(previous => ({
      revision,
      value: typeof next === "function"
        ? (next as (current: T) => T)(previous.revision === revision ? previous.value : initialValue)
        : next,
    }));
  }, [revision, initialValue]);
  return [value, setValue];
}
