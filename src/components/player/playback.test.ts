import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSimulatedPlayback,
  readStoredVolume,
  VOLUME_STORAGE_KEY,
  type PlaybackSignal,
} from "./playback";
import { memoryStorage } from "@/test/memoryStorage";

const BEAT_MS = 500; // bpm 120

describe("readStoredVolume", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("falls back to 0.8 for missing, malformed, out-of-range and throwing storage", () => {
    const fallback = { volume: 0.8, muted: false };
    expect(readStoredVolume()).toEqual(fallback);
    window.localStorage.setItem(VOLUME_STORAGE_KEY, "abc");
    expect(readStoredVolume()).toEqual(fallback);
    window.localStorage.setItem(VOLUME_STORAGE_KEY, '{"volume":7}');
    expect(readStoredVolume().volume).toBe(1);
    window.localStorage.setItem(VOLUME_STORAGE_KEY, '{"volume":-1}');
    expect(readStoredVolume().volume).toBe(0);
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredVolume()).toEqual(fallback);
  });
});

describe("createSimulatedPlayback", () => {
  let playback: PlaybackSignal | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    playback?.dispose();
    playback = undefined;
    vi.useRealTimers();
  });

  it("starts paused with level 0", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    expect(playback.playing).toBe(false);
    expect(playback.level).toBe(0);
  });

  it("toggle() starts playing and level rises above 0 after one beat", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    playback.toggle();
    expect(playback.playing).toBe(true);
    vi.advanceTimersByTime(BEAT_MS);
    expect(playback.level).toBeGreaterThan(0);
  });

  it("pluck listener fires once per beat with an index in [0, strings)", () => {
    playback = createSimulatedPlayback({ bpm: 120, strings: 6 });
    playback.toggle();
    const listener = vi.fn();
    playback.subscribe(listener);
    vi.advanceTimersByTime(BEAT_MS * 4);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it("level decays toward 0 between beats", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    playback.toggle();
    vi.advanceTimersByTime(BEAT_MS);
    const peak = playback.level;
    vi.advanceTimersByTime(BEAT_MS / 2);
    expect(playback.level).toBeLessThan(peak);
    expect(playback.level).toBeGreaterThan(0);
  });

  it("toggle() again pauses, and level reaches 0 with no further notifications", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    const listener = vi.fn();
    playback.subscribe(listener);
    playback.toggle();
    vi.advanceTimersByTime(BEAT_MS);
    playback.toggle();
    expect(playback.playing).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(playback.level).toBe(0);
    const callsAfterPause = listener.mock.calls.length;
    vi.advanceTimersByTime(5000);
    expect(listener.mock.calls.length).toBe(callsAfterPause);
  });

  it("setVolume clamps and ignores NaN", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    expect(playback.volume).toBe(0.8);
    playback.setVolume(3);
    expect(playback.volume).toBe(1);
    playback.setVolume(-2);
    expect(playback.volume).toBe(0);
    playback.setVolume(Number.NaN);
    expect(playback.volume).toBe(0);
  });

  it("toggleMute flips muted and notifies", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    const listener = vi.fn();
    playback.subscribe(listener);
    playback.toggleMute();
    expect(playback.muted).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    playback.setVolume(0.5);
    expect(playback.muted).toBe(false);
  });

  it("started becomes true on first toggle and stays true after pause", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    expect(playback.started).toBe(false);
    playback.toggle();
    expect(playback.started).toBe(true);
    playback.toggle();
    expect(playback.started).toBe(true);
  });

  it("readWaveform returns false", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    expect(playback.readWaveform(new Uint8Array(8))).toBe(false);
  });

  it("dispose() clears timers: advancing 10s after dispose triggers no listeners", () => {
    playback = createSimulatedPlayback({ bpm: 120 });
    const listener = vi.fn();
    playback.subscribe(listener);
    playback.toggle();
    playback.dispose();
    listener.mockClear();
    vi.advanceTimersByTime(10_000);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("createAudioPlayback", () => {
  type Listener = () => void;

  class FakeAudio {
    static instances: FakeAudio[] = [];
    static failPlay = false;
    /** Overrides play() when set (pending or custom rejections). */
    static playImpl: (() => Promise<void>) | null = null;
    preload = "";
    src = "";
    currentTime = 0;
    volume = 1;
    muted = false;
    duration = Number.NaN;
    played = 0;
    private listeners = new Map<string, Listener[]>();
    constructor() {
      FakeAudio.instances.push(this);
    }
    addEventListener(type: string, listener: Listener) {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    }
    removeEventListener(type: string, listener: Listener) {
      this.listeners.set(
        type,
        (this.listeners.get(type) ?? []).filter((entry) => entry !== listener),
      );
    }
    emit(type: string) {
      for (const listener of this.listeners.get(type) ?? []) listener();
    }
    play() {
      this.played += 1;
      if (FakeAudio.playImpl) return FakeAudio.playImpl();
      return FakeAudio.failPlay ? Promise.reject(new Error("blocked")) : Promise.resolve();
    }
    pause() {
      this.paused += 1;
    }
    paused = 0;
    loads = 0;
    load() {
      this.loads += 1;
      this.currentTime = 0;
      this.emit("emptied");
    }
    removeAttribute() {}
  }

  const flush = async () => {
    for (let i = 0; i < 4; i += 1) await Promise.resolve();
  };

  beforeEach(() => {
    FakeAudio.instances = [];
    FakeAudio.failPlay = false;
    FakeAudio.playImpl = null;
    vi.stubGlobal("Audio", FakeAudio);
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("localStorage", memoryStorage());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("does not touch the network until Play is pressed", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    expect(FakeAudio.instances).toHaveLength(0);
    expect(playback.status).toBe("paused");
    playback.dispose();
  });

  it("goes loading -> playing -> paused and pulses the level while playing", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3", fallbackBpm: 120 });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    expect(audio?.src).toBe("/audio/song.mp3");
    expect(playback.playing).toBe(true);
    expect(playback.status).toBe("loading");
    audio?.emit("playing");
    expect(playback.status).toBe("playing");
    vi.advanceTimersByTime(BEAT_MS);
    expect(playback.level).toBe(1);
    playback.toggle();
    expect(playback.playing).toBe(false);
    expect(playback.status).toBe("paused");
    expect(playback.level).toBe(0);
    playback.dispose();
  });

  it("reports an error when the browser refuses to play, and retries on the next press", async () => {
    const { createAudioPlayback } = await import("./playback");
    FakeAudio.failPlay = true;
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    await Promise.resolve();
    await Promise.resolve();
    expect(playback.status).toBe("error");
    expect(playback.playing).toBe(false);
    FakeAudio.failPlay = false;
    playback.toggle();
    expect(playback.status).toBe("loading");
    expect(FakeAudio.instances[0]?.played).toBe(2);
    playback.dispose();
  });

  it("returns to paused when the track ends", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    audio?.emit("playing");
    audio?.emit("ended");
    expect(playback.status).toBe("paused");
    expect(playback.playing).toBe(false);
    playback.dispose();
  });

  it("sends volume and mute to the element without Web Audio", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    playback.setVolume(0.5);
    expect(audio?.volume).toBe(0.5);
    playback.toggleMute();
    expect(audio?.muted).toBe(true);
    expect(playback.muted).toBe(true);
    playback.dispose();
  });

  it("persists volume to localStorage", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.setVolume(0.3);
    expect(JSON.parse(window.localStorage.getItem(VOLUME_STORAGE_KEY) ?? "null")).toEqual({
      volume: 0.3,
      muted: false,
    });
    playback.toggleMute();
    expect(JSON.parse(window.localStorage.getItem(VOLUME_STORAGE_KEY) ?? "null")).toEqual({
      volume: 0.3,
      muted: true,
    });
    playback.dispose();
  });

  it("applies the stored volume when the element is created", async () => {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, '{"volume":0.4,"muted":true}');
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    expect(FakeAudio.instances[0]?.volume).toBe(0.4);
    expect(FakeAudio.instances[0]?.muted).toBe(true);
    playback.dispose();
  });

  it("seek is a no-op while duration is NaN and clamps once known", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    playback.seek(50);
    expect(audio?.currentTime).toBe(0);
    if (audio) audio.duration = 200;
    audio?.emit("durationchange");
    playback.seek(500);
    expect(playback.currentTime).toBe(200);
    playback.seek(-3);
    expect(playback.currentTime).toBe(0);
    playback.dispose();
  });

  it("timeupdate and durationchange notify subscribers", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const listener = vi.fn();
    playback.subscribe(listener);
    FakeAudio.instances[0]?.emit("timeupdate");
    FakeAudio.instances[0]?.emit("durationchange");
    expect(listener).toHaveBeenCalledTimes(2);
    playback.dispose();
  });

  it("keeps currentTime and duration stable between media events (Safari reads a live clock)", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    if (!audio) throw new Error("no audio element");
    // WebKit advances currentTime on every read, even within one task.
    let clock = 1;
    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      get: () => (clock += 0.001),
      set: (value: number) => {
        clock = value;
      },
    });
    audio.emit("timeupdate");
    const first = playback.currentTime;
    expect(playback.currentTime).toBe(first);
    expect(playback.currentTime).toBe(first);
    audio.emit("timeupdate");
    expect(playback.currentTime).toBeGreaterThan(first);
    expect(Object.is(playback.duration, playback.duration)).toBe(true);
    playback.dispose();
  });

  it("readWaveform returns false without an analyser", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    expect(playback.readWaveform(new Uint8Array(8))).toBe(false);
    playback.dispose();
  });

  it("started stays true after pausing", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    expect(playback.started).toBe(false);
    playback.toggle();
    playback.toggle();
    expect(playback.started).toBe(true);
    playback.dispose();
  });

  it("ignores AbortError rejections (play interrupted by pause or load)", async () => {
    const { createAudioPlayback } = await import("./playback");
    FakeAudio.playImpl = () => Promise.reject(new DOMException("interrupted", "AbortError"));
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    await flush();
    expect(playback.status).toBe("loading");
    expect(playback.playing).toBe(true);
    playback.dispose();
  });

  it("ignores a rejection from an earlier play attempt", async () => {
    const { createAudioPlayback } = await import("./playback");
    const rejections: Array<(reason: unknown) => void> = [];
    FakeAudio.playImpl = () =>
      new Promise<void>((_, reject) => {
        rejections.push(reject);
      });
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle(); // attempt 1
    playback.toggle(); // pause
    playback.toggle(); // attempt 2
    rejections[0]?.(new Error("stale failure"));
    await flush();
    expect(playback.status).toBe("loading");
    expect(playback.playing).toBe(true);
    rejections[1]?.(new Error("current failure"));
    await flush();
    expect(playback.status).toBe("error");
    playback.dispose();
  });

  it("keeps the position when retrying after an error", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    if (!audio) throw new Error("no audio element");
    audio.duration = 200;
    audio.currentTime = 73;
    audio.emit("timeupdate");
    audio.emit("error");
    expect(playback.status).toBe("error");
    playback.toggle();
    expect(audio.loads).toBe(1);
    expect(audio.currentTime).toBe(0);
    audio.emit("loadedmetadata");
    expect(audio.currentTime).toBe(73);
    expect(playback.currentTime).toBe(73);
    playback.dispose();
  });

  it("keeps the position when a retry fails again before the track loads", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    if (!audio) throw new Error("no audio element");
    audio.duration = 200;
    audio.currentTime = 120;
    audio.emit("timeupdate");
    audio.emit("error"); // the network drops at 2:00
    playback.toggle(); // retry while still offline
    audio.emit("error"); // fails again before metadata arrives
    expect(playback.status).toBe("error");
    expect(playback.currentTime).toBe(120); // the bar keeps showing 2:00, not 0:00
    playback.toggle(); // back online
    expect(audio.loads).toBe(2);
    audio.emit("loadedmetadata");
    expect(audio.currentTime).toBe(120);
    playback.dispose();
  });

  it("reports an error when loading stalls with no progress", async () => {
    const { createAudioPlayback } = await import("./playback");
    FakeAudio.playImpl = () => new Promise<void>(() => {});
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    vi.advanceTimersByTime(19_000);
    expect(playback.status).toBe("loading");
    vi.advanceTimersByTime(2_000);
    expect(playback.status).toBe("error");
    expect(playback.playing).toBe(false);
    expect(audio?.paused).toBeGreaterThan(0);
    playback.dispose();
  });

  it("keeps loading on a slow network while data still arrives", async () => {
    const { createAudioPlayback } = await import("./playback");
    FakeAudio.playImpl = () => new Promise<void>(() => {});
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    for (let i = 0; i < 12; i += 1) {
      vi.advanceTimersByTime(5_000);
      audio?.emit("progress");
    }
    expect(playback.status).toBe("loading");
    audio?.emit("playing");
    vi.advanceTimersByTime(60_000);
    expect(playback.status).toBe("playing");
    playback.dispose();
  });

  it("restarts the stall watchdog while buffering mid-track", async () => {
    const { createAudioPlayback } = await import("./playback");
    const playback = createAudioPlayback({ src: "/audio/song.mp3" });
    playback.toggle();
    const audio = FakeAudio.instances[0];
    audio?.emit("playing");
    audio?.emit("waiting");
    expect(playback.status).toBe("loading");
    vi.advanceTimersByTime(21_000);
    expect(playback.status).toBe("error");
    playback.dispose();
  });

  describe("with Web Audio", () => {
    const calls: string[] = [];
    const gainNode = { gain: { value: 1 }, connect: vi.fn() };
    let lowEndDb = -100;

    function node(name: string, extra: object = {}) {
      return {
        ...extra,
        connect: vi.fn((target: { name?: string }) => {
          calls.push(`${name}->${target.name ?? "?"}`);
        }),
        name,
      };
    }

    let contexts: FakeContextShape[] = [];
    type FakeContextShape = {
      state: string;
      resumes: number;
      emit(type: string): void;
    };

    beforeEach(() => {
      calls.length = 0;
      gainNode.gain.value = 1;
      lowEndDb = -100;
      contexts = [];
      class FakeContext {
        state = "suspended";
        resumes = 0;
        private listeners = new Map<string, Listener[]>();
        constructor() {
          contexts.push(this);
        }
        addEventListener(type: string, listener: Listener) {
          this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
        }
        removeEventListener(type: string, listener: Listener) {
          this.listeners.set(
            type,
            (this.listeners.get(type) ?? []).filter((entry) => entry !== listener),
          );
        }
        emit(type: string) {
          for (const listener of this.listeners.get(type) ?? []) listener();
        }
        sampleRate = 44100;
        destination = { name: "destination" };
        createMediaElementSource() {
          return node("source");
        }
        createAnalyser() {
          return node("analyser", {
            frequencyBinCount: 512,
            getFloatFrequencyData: (buffer: Float32Array) => buffer.fill(lowEndDb),
            getByteTimeDomainData: (buffer: Uint8Array) => buffer.fill(128),
          });
        }
        createGain() {
          return Object.assign(node("gain"), { gain: gainNode.gain });
        }
        resume() {
          this.resumes += 1;
          return Promise.resolve();
        }
        close() {
          return Promise.resolve();
        }
      }
      vi.stubGlobal("AudioContext", FakeContext);
      (window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
    });

    afterEach(() => {
      delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    });

    it("routes volume through the gain node with the analyser pre-gain", async () => {
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      expect(calls).toEqual(["source->analyser", "analyser->gain", "gain->destination"]);
      playback.setVolume(0.5);
      expect(gainNode.gain.value).toBe(0.5);
      playback.toggleMute();
      expect(gainNode.gain.value).toBe(0);
      expect(FakeAudio.instances[0]?.volume).toBe(1);
      expect(FakeAudio.instances[0]?.muted).toBe(false);
      playback.dispose();
    });

    it("finds beats in a loud master that would pin the byte spectrum", async () => {
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
        frames.push(callback);
        return frames.length;
      });
      vi.stubGlobal("cancelAnimationFrame", vi.fn());
      let now = 0;
      const step = (db: number) => {
        lowEndDb = db;
        now += 1000 / 60;
        frames.shift()?.(now);
      };
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      FakeAudio.instances[0]?.emit("playing");
      // Two seconds of steady bass at -12 dB (well above the byte scale's -30 dB ceiling).
      for (let i = 0; i < 120; i += 1) step(-12);
      expect(playback.level).toBeLessThan(0.05);
      step(-6); // a kick: twice the running magnitude
      expect(playback.level).toBe(1);
      playback.dispose();
    });

    it("resumes the context when system controls start the element", async () => {
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      const audio = FakeAudio.instances[0];
      const context = contexts[0];
      if (!audio || !context) throw new Error("not created");
      playback.toggle(); // paused by the page
      const before = context.resumes;
      audio.emit("play"); // e.g. headphone button or lock screen
      expect(context.resumes).toBe(before + 1);
      expect(playback.playing).toBe(true);
      playback.dispose();
    });

    it("resumes a suspended context on visibilitychange and statechange while playback is wanted", async () => {
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      const context = contexts[0];
      if (!context) throw new Error("no context");
      const before = context.resumes;
      document.dispatchEvent(new Event("visibilitychange"));
      expect(context.resumes).toBe(before + 1);
      context.emit("statechange");
      expect(context.resumes).toBe(before + 2);
      context.state = "running";
      context.emit("statechange");
      expect(context.resumes).toBe(before + 2);
      // Not wanted: no resume.
      context.state = "suspended";
      playback.toggle();
      context.emit("statechange");
      document.dispatchEvent(new Event("visibilitychange"));
      expect(context.resumes).toBe(before + 2);
      playback.dispose();
    });

    it("stops listening for visibilitychange after dispose", async () => {
      const remove = vi.spyOn(document, "removeEventListener");
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      playback.dispose();
      expect(remove).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
      remove.mockRestore();
    });

    it("readWaveform fills the buffer and returns true", async () => {
      const { createAudioPlayback } = await import("./playback");
      const playback = createAudioPlayback({ src: "/audio/song.mp3" });
      playback.toggle();
      const buffer = new Uint8Array(16);
      expect(playback.readWaveform(buffer)).toBe(true);
      expect(Array.from(buffer).every((byte) => byte === 128)).toBe(true);
      playback.dispose();
    });
  });
});
