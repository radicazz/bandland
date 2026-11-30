"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { site } from "@/config/site";
import {
  createAudioPlayback,
  readStoredVolume,
  type PlaybackSignal,
  type PlaybackStatus,
} from "./playback";

export type PlaybackHost = PlaybackSignal & {
  /** Starts a fresh driver; the returned cleanup disposes it. StrictMode-safe. */
  attach(): () => void;
};

type DriverFactory = () => PlaybackSignal;

const playFeaturedTrack: DriverFactory = () => createAudioPlayback({ src: site.featuredTrack.src });

/**
 * A stable facade so consumers keep one object across StrictMode remounts while
 * the underlying driver (its audio element and timers) lives only between
 * attach and detach.
 *
 * A `persistent` host keeps its driver when the last provider detaches, and the
 * next provider to attach picks the same driver up again. The site's own player
 * is persistent: switching language moves to the other `[locale]` root layout
 * params, which remounts the whole layout (and this provider) during a client
 * navigation, and the track has to keep playing through that.
 */
export function createPlaybackHost(
  createDriver: DriverFactory,
  { persistent = false }: { persistent?: boolean } = {},
): PlaybackHost {
  const listeners = new Set<() => void>();
  let driver: PlaybackSignal | null = null;

  const notify = () => {
    for (const listener of [...listeners]) listener();
  };

  return {
    get playing() {
      return driver?.playing ?? false;
    },
    get status(): PlaybackStatus {
      return driver?.status ?? "paused";
    },
    get level() {
      return driver?.level ?? 0;
    },
    get volume() {
      return driver?.volume ?? readStoredVolume().volume;
    },
    get muted() {
      return driver?.muted ?? readStoredVolume().muted;
    },
    get currentTime() {
      return driver?.currentTime ?? 0;
    },
    get duration() {
      return driver?.duration ?? Number.NaN;
    },
    get started() {
      return driver?.started ?? false;
    },
    pluck(stringIndex: number) {
      driver?.pluck(stringIndex);
    },
    setVolume(value: number) {
      driver?.setVolume(value);
    },
    toggleMute() {
      driver?.toggleMute();
    },
    seek(seconds: number) {
      driver?.seek(seconds);
    },
    readWaveform(target: Uint8Array) {
      return driver?.readWaveform(target) ?? false;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    toggle() {
      driver?.toggle();
    },
    dispose() {
      driver?.dispose();
      driver = null;
    },
    attach() {
      const current = persistent && driver ? driver : createDriver();
      driver = current;
      const unsubscribe = current.subscribe(notify);
      notify(); // consumers rendered before attach read the new driver's state
      return () => {
        unsubscribe();
        if (persistent) return;
        current.dispose();
        if (driver === current) driver = null;
        notify();
      };
    },
  };
}

let featuredTrackHost: PlaybackHost | null = null;

/** The site player's host: one per page load, shared by every provider that mounts. */
function getFeaturedTrackHost(): PlaybackHost {
  featuredTrackHost ??= createPlaybackHost(playFeaturedTrack, { persistent: true });
  return featuredTrackHost;
}

const PlaybackContext = createContext<PlaybackSignal | null>(null);

/**
 * Owns the site's playback. Rendered by the public root layout, so the track keeps
 * playing in a background tab (the canvas stops drawing on its own), across
 * client-side navigation and across the language switch (which remounts the
 * layout); a full reload resets it. An injected `createDriver` (tests) gets a
 * host of its own that disposes its driver on unmount.
 */
export function PlaybackProvider({
  children,
  createDriver = playFeaturedTrack,
}: {
  children: React.ReactNode;
  createDriver?: DriverFactory;
}) {
  const [host] = useState(() =>
    createDriver === playFeaturedTrack ? getFeaturedTrackHost() : createPlaybackHost(createDriver),
  );

  useEffect(() => host.attach(), [host]);

  return <PlaybackContext.Provider value={host}>{children}</PlaybackContext.Provider>;
}

export function usePlayback(): PlaybackSignal {
  const signal = useContext(PlaybackContext);
  if (!signal) throw new Error("usePlayback must be used inside <PlaybackProvider>");
  return signal;
}
