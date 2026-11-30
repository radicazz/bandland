import { useEffect } from "react";
import { site } from "@/config/site";
import type { PlaybackSignal } from "./playback";

const ACTIONS = ["play", "pause", "stop", "seekto", "seekbackward", "seekforward"] as const;
const DEFAULT_SEEK_OFFSET = 10;
// A position that drifts this far from where the system clock would put it is re-sent.
const POSITION_TOLERANCE_S = 1;

const ARTWORK: MediaImage[] = [
  { src: "/photos/01-guitar-bass-square.webp", sizes: "900x900", type: "image/webp" },
];

type MediaSessionDetails = { seekTime?: number; seekOffset?: number };

function mediaSession(): MediaSession | null {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return null;
  return navigator.mediaSession ?? null;
}

/**
 * Lock screen, notification and hardware media keys: track title, artist and
 * artwork, play/pause/seek/stop handlers, playback state and position. Active
 * while `active` is true (the player bar is shown); everything is cleared again
 * when it turns false or the component unmounts. A no-op where unsupported.
 */
export function useMediaSession(signal: PlaybackSignal, active: boolean): void {
  useEffect(() => {
    const session = mediaSession();
    if (!active || !session) return;

    if (typeof MediaMetadata === "function") {
      try {
        session.metadata = new MediaMetadata({
          title: site.featuredTrack.title,
          artist: site.name,
          artwork: ARTWORK,
        });
      } catch {
        // Metadata is cosmetic; the controls still work without it.
      }
    }

    const seekBy = (offset: number) => signal.seek(Math.max(0, signal.currentTime + offset));
    const handlers: Record<(typeof ACTIONS)[number], (details: MediaSessionDetails) => void> = {
      // Idempotent: a system "play" while already loading must not pause.
      play: () => {
        if (!signal.playing) signal.toggle();
      },
      pause: () => {
        if (signal.playing) signal.toggle();
      },
      stop: () => {
        if (signal.playing) signal.toggle();
        signal.seek(0);
      },
      seekto: (details) => {
        if (typeof details.seekTime === "number") signal.seek(details.seekTime);
      },
      seekbackward: (details) => seekBy(-(details.seekOffset ?? DEFAULT_SEEK_OFFSET)),
      seekforward: (details) => seekBy(details.seekOffset ?? DEFAULT_SEEK_OFFSET),
    };
    const setHandler = (
      action: (typeof ACTIONS)[number],
      handler: ((details: MediaSessionDetails) => void) | null,
    ) => {
      try {
        session.setActionHandler(action, handler as MediaSessionActionHandler | null);
      } catch {
        // Browsers throw for actions they do not support.
      }
    };
    for (const action of ACTIONS) setHandler(action, handlers[action]);

    // Position is sent on changes the system clock cannot predict (seek, pause,
    // duration), not on every tick; the browser extrapolates between updates.
    let sent: { playing: boolean; duration: number; position: number; at: number } | null = null;
    const sync = () => {
      const playing = signal.playing;
      try {
        session.playbackState = playing ? "playing" : "paused";
      } catch {
        // Read-only in some implementations.
      }
      const duration = signal.duration;
      const position = signal.currentTime;
      if (typeof session.setPositionState !== "function") return;
      if (!Number.isFinite(duration) || duration <= 0 || position < 0 || position > duration) {
        return;
      }
      const now = performance.now();
      if (sent && sent.playing === playing && sent.duration === duration) {
        const expected = sent.position + (playing ? (now - sent.at) / 1000 : 0);
        if (Math.abs(expected - position) < POSITION_TOLERANCE_S) return;
      }
      try {
        session.setPositionState({ duration, playbackRate: 1, position });
        sent = { playing, duration, position, at: now };
      } catch {
        // Invalid state (e.g. a stale duration); the next change tries again.
      }
    };
    sync();
    const unsubscribe = signal.subscribe(sync);

    return () => {
      unsubscribe();
      for (const action of ACTIONS) setHandler(action, null);
      try {
        session.metadata = null;
        session.playbackState = "none";
        session.setPositionState?.();
      } catch {
        // Nothing left to clear.
      }
    };
  }, [signal, active]);
}
