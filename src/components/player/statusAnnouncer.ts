import { useEffect, useSyncExternalStore } from "react";

/**
 * Counts mounted Play buttons whose status line is already a live region, so the
 * player bar can keep its own status visible but silent instead of announcing
 * the same loading or error message twice.
 */
let count = 0;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call from a component that announces playback status itself. */
export function useAnnouncesPlaybackStatus(): void {
  useEffect(() => {
    count += 1;
    notify();
    return () => {
      count -= 1;
      notify();
    };
  }, []);
}

/** True while another component on the page announces playback status. */
export function usePlaybackStatusAnnounced(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => count > 0,
    () => false,
  );
}
