import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatTime } from "./formatTime";
import { PlayerBar } from "./PlayerBar";
import { PlaybackProvider, usePlayback } from "@/components/player/PlaybackProvider";
import { PlayButton } from "@/components/player/PlayButton";
import {
  createSimulatedPlayback,
  type PlaybackSignal,
  type PlaybackStatus,
} from "@/components/player/playback";
import { translations } from "@/i18n/translations";
import { memoryStorage } from "@/test/memoryStorage";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

const labels = translations.en.player;

beforeEach(() => {
  navigation.pathname = "/";
  vi.stubGlobal("localStorage", memoryStorage());
  // jsdom has no 2D canvas; the waveform skips drawing without a context.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderBar(createDriver: () => PlaybackSignal = () => createSimulatedPlayback()) {
  let signal: PlaybackSignal | null = null;
  function Probe() {
    const current = usePlayback();
    useEffect(() => {
      signal = current;
    }, [current]);
    return null;
  }
  const utils = render(
    <PlaybackProvider createDriver={createDriver}>
      <Probe />
      <PlayerBar labels={labels} />
    </PlaybackProvider>,
  );
  const current = () => {
    if (!signal) throw new Error("signal not captured");
    return signal;
  };
  return { ...utils, signal: current, play: () => act(() => current().toggle()) };
}

const region = () => screen.queryByRole("region", { name: labels.region });

/** A simulated driver whose status the test can set (loading and error are not simulated). */
function withStatus(initial: PlaybackStatus) {
  const driver = createSimulatedPlayback();
  const listeners = new Set<() => void>();
  let status = initial;
  const signal: PlaybackSignal = Object.create(driver, {
    status: { get: () => status },
    subscribe: {
      value: (listener: () => void) => {
        listeners.add(listener);
        const off = driver.subscribe(listener);
        return () => {
          listeners.delete(listener);
          off();
        };
      },
    },
  });
  return {
    signal,
    setStatus(next: PlaybackStatus) {
      status = next;
      act(() => {
        for (const listener of [...listeners]) listener();
      });
    },
  };
}

const trackLabels = translations.en.home.track;

type FakeSession = {
  metadata: { title: string; artist: string; artwork: MediaImage[] } | null;
  playbackState: string;
  handlers: Map<string, ((details: Record<string, unknown>) => void) | null>;
  setActionHandler: (
    action: string,
    handler: ((details: Record<string, unknown>) => void) | null,
  ) => void;
  setPositionState: ReturnType<typeof vi.fn>;
};

function installMediaSession(): FakeSession {
  const session: FakeSession = {
    metadata: null,
    playbackState: "none",
    handlers: new Map(),
    setActionHandler(action, handler) {
      if (action === "skipad") throw new TypeError("unsupported");
      session.handlers.set(action, handler);
    },
    setPositionState: vi.fn(),
  };
  Object.defineProperty(navigator, "mediaSession", { configurable: true, value: session });
  vi.stubGlobal(
    "MediaMetadata",
    class {
      title: string;
      artist: string;
      artwork: MediaImage[];
      constructor(init: { title: string; artist: string; artwork: MediaImage[] }) {
        this.title = init.title;
        this.artist = init.artist;
        this.artwork = init.artwork;
      }
    },
  );
  return session;
}

describe("PlayerBar", () => {
  it("renders nothing before playback has started", () => {
    const { container } = renderBar();
    expect(region()).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it("appears after the first toggle as a labelled region", () => {
    const { play } = renderBar();
    play();
    expect(region()).toBeInTheDocument();
    expect(screen.getByText("Engel uit die Hemel")).toBeInTheDocument();
  });

  it("play/pause button toggles the signal and its label", () => {
    const { play, signal } = renderBar();
    play();
    fireEvent.click(screen.getByRole("button", { name: labels.pause }));
    expect(signal().playing).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: labels.play }));
    expect(signal().playing).toBe(true);
    expect(screen.getByRole("button", { name: labels.pause })).toBeInTheDocument();
  });

  it("play/pause swaps its label only, without aria-pressed", () => {
    const { play } = renderBar();
    play();
    expect(screen.getByRole("button", { name: labels.pause })).not.toHaveAttribute("aria-pressed");
  });

  it("mute button keeps its label and flips aria-pressed", () => {
    const { play, signal } = renderBar();
    play();
    const mute = screen.getByRole("button", { name: labels.mute });
    expect(mute).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(mute);
    expect(signal().muted).toBe(true);
    expect(screen.getByRole("button", { name: labels.mute })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows loading and error status in a polite live region", () => {
    const controlled = withStatus("playing");
    const { play } = renderBar(() => controlled.signal);
    play();
    const live = region()?.querySelector("[aria-live]");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live?.textContent).toBe("");
    controlled.setStatus("loading");
    expect(live).toHaveTextContent(labels.loading);
    controlled.setStatus("error");
    expect(live).toHaveTextContent(labels.error);
    controlled.setStatus("playing");
    expect(live?.textContent).toBe("");
  });

  it("stays quiet while the hero Play button announces the same status", () => {
    const controlled = withStatus("playing");
    let signal: PlaybackSignal | null = null;
    function Probe() {
      const current = usePlayback();
      useEffect(() => {
        signal = current;
      }, [current]);
      return null;
    }
    const { unmount } = render(
      <PlaybackProvider createDriver={() => controlled.signal}>
        <Probe />
        <PlayButton labels={trackLabels} variant="zine" />
        <PlayerBar labels={labels} />
      </PlaybackProvider>,
    );
    act(() => signal?.toggle());
    controlled.setStatus("error");
    const live = region()?.querySelector("[aria-live]");
    expect(live).toHaveAttribute("aria-live", "off");
    // The status is still visible in the bar.
    expect(live).toHaveTextContent(labels.error);
    unmount();
  });

  it("volume slider calls setVolume with the slider value / 100", () => {
    const { play, signal } = renderBar();
    play();
    const setVolume = vi.spyOn(signal(), "setVolume");
    const slider = screen.getByRole("slider", { name: labels.volume });
    expect(slider).toHaveValue("80");
    fireEvent.change(slider, { target: { value: "40" } });
    expect(setVolume).toHaveBeenCalledWith(0.4);
    expect(signal().volume).toBeCloseTo(0.4);
  });

  it("seek slider is disabled while duration is unknown", () => {
    const { play } = renderBar();
    play();
    const seek = screen.getByRole("slider", { name: labels.seek });
    expect(seek).toBeDisabled();
    expect(seek).toHaveAttribute("aria-valuetext", "0:00 of 0:00");
  });

  it("seek slider seeks within a known duration, in 5 s steps from the keyboard", () => {
    const driver = createSimulatedPlayback();
    const seekSpy = vi.fn();
    const timed: PlaybackSignal = Object.create(driver, {
      currentTime: { get: () => 62 },
      duration: { get: () => 187 },
      seek: { value: seekSpy },
    });
    const { play } = renderBar(() => timed);
    play();
    const seek = screen.getByRole("slider", { name: labels.seek });
    expect(seek).toBeEnabled();
    expect(seek).toHaveAttribute("aria-valuetext", "1:02 of 3:07");
    fireEvent.change(seek, { target: { value: "90.5" } });
    expect(seekSpy).toHaveBeenCalledWith(90.5);
    fireEvent.keyDown(seek, { key: "ArrowRight" });
    expect(seekSpy).toHaveBeenLastCalledWith(67);
    fireEvent.keyDown(seek, { key: "ArrowLeft" });
    expect(seekSpy).toHaveBeenLastCalledWith(57);
  });

  it("ignores arrow keys held with a modifier", () => {
    const driver = createSimulatedPlayback();
    const seekSpy = vi.fn();
    const timed: PlaybackSignal = Object.create(driver, {
      currentTime: { get: () => 62 },
      duration: { get: () => 187 },
      seek: { value: seekSpy },
    });
    const { play } = renderBar(() => timed);
    play();
    const seek = screen.getByRole("slider", { name: labels.seek });
    const notPrevented = fireEvent.keyDown(seek, { key: "ArrowLeft", altKey: true });
    expect(notPrevented).toBe(true);
    expect(seekSpy).not.toHaveBeenCalled();
  });

  it("close pauses playback and hides the bar; it reappears on the next play", () => {
    const { play, signal } = renderBar();
    play();
    fireEvent.click(screen.getByRole("button", { name: labels.close }));
    expect(signal().playing).toBe(false);
    expect(region()).toBeNull();
    play();
    expect(region()).toBeInTheDocument();
  });

  it("on close, focuses the hero Play button only when it is on screen, without scrolling", () => {
    const content = document.createElement("main");
    content.id = "content";
    content.tabIndex = -1;
    const hero = document.createElement("button");
    hero.id = "featured-track-play";
    document.body.append(content, hero);
    const focusCalls: [string, FocusOptions | undefined][] = [];
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (
      this: HTMLElement,
      options?: FocusOptions,
    ) {
      focusCalls.push([this.id, options]);
    });
    const inView = { top: 100, bottom: 148 } as DOMRect;
    const scrolledAway = { top: -900, bottom: -852 } as DOMRect;
    const rect = vi.spyOn(hero, "getBoundingClientRect");

    try {
      const { play } = renderBar();
      play();
      rect.mockReturnValue(scrolledAway);
      fireEvent.click(screen.getByRole("button", { name: labels.close }));
      expect(focusCalls.at(-1)).toEqual(["content", { preventScroll: true }]);

      play();
      rect.mockReturnValue(inView);
      fireEvent.click(screen.getByRole("button", { name: labels.close }));
      expect(focusCalls.at(-1)).toEqual(["featured-track-play", { preventScroll: true }]);
    } finally {
      content.remove();
      hero.remove();
    }
  });

  it("renders nothing on /admin routes", () => {
    navigation.pathname = "/admin/shows";
    const { play } = renderBar();
    play();
    expect(region()).toBeNull();
  });

  it("pauses playback when navigating to /admin", () => {
    const { play, signal, rerender } = renderBar();
    play();
    expect(signal().playing).toBe(true);
    navigation.pathname = "/admin";
    rerender(
      <PlaybackProvider createDriver={() => createSimulatedPlayback()}>
        <PlayerBar labels={labels} />
      </PlaybackProvider>,
    );
    expect(signal().playing).toBe(false);
  });

  it("reserves its height at the bottom of the page while shown", () => {
    const { play } = renderBar();
    play();
    // On <html>, so the scroll root's scroll-padding can read it too.
    const root = document.documentElement.style;
    expect(root.getPropertyValue("--player-clear")).toMatch(/px$/);
    fireEvent.click(screen.getByRole("button", { name: labels.close }));
    expect(root.getPropertyValue("--player-clear")).toBe("");
  });

  describe("media session", () => {
    afterEach(() => {
      delete (navigator as unknown as { mediaSession?: unknown }).mediaSession;
    });

    it("publishes metadata, state and controls while the bar is shown, and clears them on close", () => {
      const session = installMediaSession();
      const { play, signal } = renderBar();
      expect(session.metadata).toBeNull();
      play();
      expect(session.metadata?.title).toBe("Engel uit die Hemel");
      expect(session.metadata?.artist).toBe("schmät");
      expect(session.metadata?.artwork[0]?.src).toMatch(/^\/photos\/.+\.webp$/);
      expect(session.playbackState).toBe("playing");
      for (const action of ["play", "pause", "stop", "seekto", "seekbackward", "seekforward"]) {
        expect(session.handlers.get(action)).toEqual(expect.any(Function));
      }

      act(() => session.handlers.get("pause")?.({ action: "pause" }));
      expect(signal().playing).toBe(false);
      expect(session.playbackState).toBe("paused");
      act(() => session.handlers.get("pause")?.({ action: "pause" }));
      expect(signal().playing).toBe(false);
      act(() => session.handlers.get("play")?.({ action: "play" }));
      act(() => session.handlers.get("play")?.({ action: "play" }));
      expect(signal().playing).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: labels.close }));
      expect(session.metadata).toBeNull();
      expect(session.playbackState).toBe("none");
      for (const action of ["play", "pause", "stop", "seekto", "seekbackward", "seekforward"]) {
        expect(session.handlers.get(action)).toBeNull();
      }
    });

    it("seeks from system controls and reports the position", () => {
      const session = installMediaSession();
      const driver = createSimulatedPlayback();
      const seekSpy = vi.fn();
      const timed: PlaybackSignal = Object.create(driver, {
        currentTime: { get: () => 62 },
        duration: { get: () => 187 },
        seek: { value: seekSpy },
      });
      const { play } = renderBar(() => timed);
      play();
      expect(session.setPositionState).toHaveBeenCalledWith({
        duration: 187,
        playbackRate: 1,
        position: 62,
      });
      act(() => session.handlers.get("seekto")?.({ action: "seekto", seekTime: 100 }));
      expect(seekSpy).toHaveBeenLastCalledWith(100);
      act(() => session.handlers.get("seekforward")?.({ action: "seekforward" }));
      expect(seekSpy).toHaveBeenLastCalledWith(72);
      act(() => session.handlers.get("seekbackward")?.({ action: "seekbackward", seekOffset: 30 }));
      expect(seekSpy).toHaveBeenLastCalledWith(32);
      act(() => session.handlers.get("stop")?.({ action: "stop" }));
      expect(timed.playing).toBe(false);
      expect(seekSpy).toHaveBeenLastCalledWith(0);
    });

    it("works without Media Session support", () => {
      const { play } = renderBar();
      expect(() => play()).not.toThrow();
      expect(region()).toBeInTheDocument();
    });
  });
});

describe("formatTime", () => {
  it.each([
    [Number.NaN, "0:00"],
    [Number.POSITIVE_INFINITY, "0:00"],
    [-3, "0:00"],
    [0, "0:00"],
    [187, "3:07"],
    [187.9, "3:07"],
    [3661, "61:01"],
  ])("formats %s as %s", (seconds, expected) => {
    expect(formatTime(seconds)).toBe(expected);
  });
});
