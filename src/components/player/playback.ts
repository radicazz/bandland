/**
 * paused: idle or stopped. loading: Play was pressed and the track is buffering.
 * playing: audible. error: the track could not be loaded or played.
 */
export type PlaybackStatus = "paused" | "loading" | "playing" | "error";

export type PlaybackSignal = {
  /** True while Play is engaged (loading or audible). */
  readonly playing: boolean;
  readonly status: PlaybackStatus;
  readonly level: number; // 0..1, decaying envelope
  readonly volume: number; // 0..1, default 0.8
  readonly muted: boolean;
  readonly currentTime: number; // seconds, 0 before load
  readonly duration: number; // seconds; NaN until known
  /** True once toggle() has started playback at least once. */
  readonly started: boolean;
  pluck(stringIndex: number): void;
  subscribe(listener: () => void): () => void;
  toggle(): void;
  /** Non-finite values are ignored; clamps to [0, 1]; unmutes when above 0. */
  setVolume(value: number): void;
  toggleMute(): void;
  /** No-op unless the duration is known; clamps to [0, duration]. */
  seek(seconds: number): void;
  /** Fills `target` with time-domain bytes; false when there is no analyser. */
  readWaveform(target: Uint8Array): boolean;
  dispose(): void;
};

export const VOLUME_STORAGE_KEY = "bandland-volume";
export const DEFAULT_VOLUME = 0.8;

type StoredVolume = { volume: number; muted: boolean };

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function readStoredVolume(): StoredVolume {
  const fallback = { volume: DEFAULT_VOLUME, muted: false };
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return fallback;
    const { volume, muted } = parsed as { volume?: unknown; muted?: unknown };
    if (typeof volume !== "number" || !Number.isFinite(volume)) return fallback;
    return { volume: clampVolume(volume), muted: muted === true };
  } catch {
    return fallback;
  }
}

function writeStoredVolume(value: StoredVolume): void {
  try {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the session still works.
  }
}

// Fixed 8-step riff expressed as string indexes.
const RIFF: readonly number[] = [0, 2, 3, 2, 0, 4, 3, 1];
const DEFAULT_BPM = 96;
const DEFAULT_STRINGS = 6;
const DECAY_TICK_MS = 50;
const DECAY_PER_TICK = 0.88;
const LEVEL_FLOOR = 0.001;

export function createSimulatedPlayback(
  opts: { bpm?: number; strings?: number } = {},
): PlaybackSignal {
  const beatMs = 60_000 / (opts.bpm ?? DEFAULT_BPM);
  const strings = Math.max(1, Math.floor(opts.strings ?? DEFAULT_STRINGS));

  const listeners = new Set<() => void>();
  let playing = false;
  let level = 0;
  let step = 0;
  let disposed = false;
  let started = false;
  let volume = DEFAULT_VOLUME;
  let muted = false;
  let beatTimer: ReturnType<typeof setInterval> | undefined;
  let decayTimer: ReturnType<typeof setInterval> | undefined;

  function notify(): void {
    for (const listener of [...listeners]) listener();
  }

  function stopDecay(): void {
    if (decayTimer !== undefined) {
      clearInterval(decayTimer);
      decayTimer = undefined;
    }
  }

  function decayTick(): void {
    level *= DECAY_PER_TICK;
    if (level < LEVEL_FLOOR) {
      level = 0;
      stopDecay();
    }
  }

  function startDecay(): void {
    if (decayTimer === undefined) {
      decayTimer = setInterval(decayTick, DECAY_TICK_MS);
    }
  }

  function pluck(stringIndex: number): void {
    if (disposed || !Number.isInteger(stringIndex) || stringIndex < 0 || stringIndex >= strings) {
      return;
    }
    level = 1;
    startDecay();
    notify();
  }

  function beat(): void {
    const riffIndex = RIFF[step % RIFF.length] ?? 0;
    step += 1;
    pluck(riffIndex % strings);
  }

  return {
    get playing() {
      return playing;
    },
    get status(): PlaybackStatus {
      return playing ? "playing" : "paused";
    },
    get level() {
      return level;
    },
    get volume() {
      return volume;
    },
    get muted() {
      return muted;
    },
    currentTime: 0,
    duration: Number.NaN,
    get started() {
      return started;
    },
    pluck,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setVolume(value: number): void {
      if (disposed || !Number.isFinite(value)) return;
      volume = clampVolume(value);
      if (volume > 0) muted = false;
      notify();
    },
    toggleMute(): void {
      if (disposed) return;
      muted = !muted;
      notify();
    },
    seek(): void {},
    readWaveform(): boolean {
      return false;
    },
    toggle(): void {
      if (disposed) return;
      playing = !playing;
      if (playing) {
        started = true;
        beatTimer = setInterval(beat, beatMs);
      } else if (beatTimer !== undefined) {
        clearInterval(beatTimer);
        beatTimer = undefined;
      }
      notify();
    },
    dispose(): void {
      disposed = true;
      playing = false;
      if (beatTimer !== undefined) {
        clearInterval(beatTimer);
        beatTimer = undefined;
      }
      stopDecay();
      listeners.clear();
    },
  };
}

// Onset detection on the low end of the mix (kick, bass, palm-muted chugs).
const ANALYSER_FFT_SIZE = 1024;
const LOW_END_HZ = 180;
const ONSET_RATIO = 1.35; // a beat is this much louder than the running average
const ONSET_FLOOR = 0.001; // linear magnitude (≈ -60 dB); ignore onsets in near-silence
const ONSET_GAP_MS = 140; // at most ~7 plucks a second
const AVERAGE_PER_SECOND = 4; // running-average rate, independent of the frame rate
const LEVEL_DECAY_PER_SECOND = 2.6; // matches the simulated driver's 0.88 per 50 ms
/**
 * Loading turns into an error after this long without any sign of data (progress,
 * canplay, timeupdate, ...). Each sign restarts it, so slow but flowing networks never trip it.
 */
export const STALL_TIMEOUT_MS = 20_000;
// Media events that show the download or playback is still moving.
const PROGRESS_EVENTS = ["progress", "loadeddata", "canplay", "timeupdate"] as const;

// DOMException is not an Error subclass in every runtime, so match on the name.
function isAbort(reason: unknown): boolean {
  return (
    typeof reason === "object" &&
    reason !== null &&
    (reason as { name?: unknown }).name === "AbortError"
  );
}

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? scope.webkitAudioContext ?? null;
}

/**
 * Plays a real track through an <audio> element and turns its low end into the
 * same decaying envelope the simulated driver produces: `level` jumps to 1 on
 * each detected beat (which plucks a string) and decays in between. The file is
 * only requested when Play is first pressed. Without Web Audio the track still
 * plays and the envelope falls back to a fixed-tempo pulse.
 */
export function createAudioPlayback(opts: { src: string; fallbackBpm?: number }): PlaybackSignal {
  const listeners = new Set<() => void>();
  let status: PlaybackStatus = "paused";
  let wantsPlay = false;
  let level = 0;
  let disposed = false;
  let audio: HTMLAudioElement | null = null;
  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let gain: GainNode | null = null;
  let started = false;
  const stored = readStoredVolume();
  let volume = stored.volume;
  let muted = stored.muted;
  let bins: Float32Array<ArrayBuffer> | null = null;
  let lowBins = 1;
  let average = 0;
  let lastOnset = 0;
  let lastFrame = 0;
  let frame = 0;
  let pulseTimer: ReturnType<typeof setInterval> | undefined;
  let stallTimer: ReturnType<typeof setTimeout> | undefined;
  // Only the latest play() attempt may report a failure.
  let attemptSeq = 0;
  // Where to pick up again after a failed load restarts the request.
  let resumeAt = 0;
  // Snapshots of the element's clock. WebKit returns a live value from
  // `currentTime` on every read, so exposing it directly makes React's
  // useSyncExternalStore see a new snapshot each render and loop until it throws.
  let time = 0;
  let length = Number.NaN;

  function notify(): void {
    for (const listener of [...listeners]) listener();
  }

  function syncClock(): void {
    // While a retry reloads the track, keep showing where it will resume, not 0:00.
    time = resumeAt > 0 ? resumeAt : (audio?.currentTime ?? 0);
    length = audio?.duration ?? Number.NaN;
  }

  function clearStallWatch(): void {
    if (stallTimer !== undefined) clearTimeout(stallTimer);
    stallTimer = undefined;
  }

  function fail(): void {
    wantsPlay = false; // first, so the element's pause listener leaves the status alone
    clearStallWatch();
    stopAnalysis();
    setStatus("error");
  }

  function onStall(): void {
    stallTimer = undefined;
    if (!wantsPlay || status !== "loading") return;
    fail();
    try {
      audio?.pause();
    } catch {
      // Nothing to stop without media support.
    }
  }

  function setStatus(next: PlaybackStatus): void {
    if (next === "loading") {
      // Restart the watchdog each time loading begins (Play, or buffering mid-track).
      clearStallWatch();
      stallTimer = setTimeout(onStall, STALL_TIMEOUT_MS);
    } else {
      clearStallWatch();
    }
    if (status === next) return;
    status = next;
    notify();
  }

  // Browsers suspend or interrupt the context (background tabs, iOS calls and lock
  // screen). Without a running context the element plays into a silent graph.
  function resumeContext(): void {
    if (!context || !wantsPlay) return;
    const state: string = context.state;
    if (state === "running" || state === "closed") return;
    try {
      void context.resume().catch(() => undefined);
    } catch {
      // Older implementations without a promise: nothing to recover.
    }
  }

  function onVisibilityChange(): void {
    resumeContext();
  }

  function onset(now: number): void {
    lastOnset = now;
    level = 1;
    notify();
  }

  function tick(now: number): void {
    frame = 0;
    if (disposed || status !== "playing") return;
    const dt = lastFrame === 0 ? 0 : Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    level *= Math.exp(-LEVEL_DECAY_PER_SECOND * dt);
    if (level < 0.001) level = 0;
    if (analyser && bins) {
      // Linear magnitudes, not the byte data: a loud master pins the byte scale
      // (it tops out at -30 dB), so beats never stand out from the average.
      // Bin 0 is DC and is skipped.
      analyser.getFloatFrequencyData(bins);
      let sum = 0;
      for (let i = 1; i <= lowBins; i += 1) sum += 10 ** ((bins[i] ?? -Infinity) / 20);
      const energy = sum / lowBins;
      if (
        energy > ONSET_FLOOR &&
        energy > average * ONSET_RATIO &&
        now - lastOnset > ONSET_GAP_MS
      ) {
        onset(now);
      }
      average += (energy - average) * (1 - Math.exp(-AVERAGE_PER_SECOND * dt));
    }
    frame = window.requestAnimationFrame(tick);
  }

  function startAnalysis(): void {
    lastFrame = 0;
    if (frame === 0 && typeof window.requestAnimationFrame === "function") {
      frame = window.requestAnimationFrame(tick);
    }
    if (!analyser && pulseTimer === undefined) {
      const beatMs = 60_000 / (opts.fallbackBpm ?? DEFAULT_BPM);
      pulseTimer = setInterval(() => onset(performance.now()), beatMs);
    }
  }

  function stopAnalysis(): void {
    if (frame !== 0) window.cancelAnimationFrame(frame);
    frame = 0;
    if (pulseTimer !== undefined) clearInterval(pulseTimer);
    pulseTimer = undefined;
    level = 0;
  }

  // Through the gain node when Web Audio is up (the analyser stays pre-gain), else the element.
  function applyVolume(): void {
    if (gain) {
      gain.gain.value = muted ? 0 : volume;
    } else if (audio) {
      audio.volume = volume;
      audio.muted = muted;
    }
  }

  function connectAnalyser(element: HTMLAudioElement): void {
    const Context = audioContextConstructor();
    if (!Context) return;
    try {
      context = new Context();
      context.addEventListener?.("statechange", resumeContext);
      const source = context.createMediaElementSource(element);
      analyser = context.createAnalyser();
      analyser.fftSize = ANALYSER_FFT_SIZE;
      analyser.smoothingTimeConstant = 0.6;
      const output = context.createGain();
      source.connect(analyser);
      analyser.connect(output);
      output.connect(context.destination);
      gain = output;
      bins = new Float32Array(analyser.frequencyBinCount);
      const binHz = context.sampleRate / ANALYSER_FFT_SIZE;
      lowBins = Math.max(1, Math.round(LOW_END_HZ / binHz));
    } catch {
      // The element keeps playing on its own; the envelope uses the pulse instead.
      analyser = null;
      bins = null;
      gain = null;
    }
  }

  function ensureAudio(): HTMLAudioElement {
    if (audio) return audio;
    const element = new Audio();
    element.preload = "none";
    element.addEventListener("playing", () => {
      if (!wantsPlay) return;
      setStatus("playing");
      startAnalysis();
    });
    // System media controls (keyboard keys, headphones) can start or stop the element directly.
    element.addEventListener("play", () => {
      if (!wantsPlay) {
        wantsPlay = true;
        setStatus("loading");
      }
      resumeContext();
    });
    element.addEventListener("pause", () => {
      if (!wantsPlay) return;
      wantsPlay = false;
      stopAnalysis();
      setStatus("paused");
    });
    element.addEventListener("waiting", () => {
      if (wantsPlay) setStatus("loading");
    });
    for (const type of PROGRESS_EVENTS) {
      element.addEventListener(type, () => {
        if (stallTimer !== undefined) setStatus("loading"); // restarts the watchdog
      });
    }
    element.addEventListener("loadedmetadata", () => {
      if (resumeAt > 0 && Number.isFinite(element.duration) && resumeAt < element.duration) {
        element.currentTime = resumeAt;
      }
      resumeAt = 0;
    });
    element.addEventListener("ended", () => {
      wantsPlay = false;
      element.currentTime = 0;
      syncClock();
      stopAnalysis();
      setStatus("paused");
    });
    element.addEventListener("error", () => {
      fail();
    });
    for (const type of ["timeupdate", "durationchange", "loadedmetadata", "seeked", "emptied"]) {
      element.addEventListener(type, () => {
        syncClock();
        notify();
      });
    }
    element.src = opts.src;
    audio = element;
    // Created inside the click that pressed Play, so browsers allow it to start.
    connectAnalyser(element);
    if (context && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    applyVolume();
    return element;
  }

  function play(): void {
    const element = ensureAudio();
    // After a failed load, start the request over instead of replaying the error,
    // and pick up where the track stopped once the new metadata arrives.
    if (status === "error") {
      // Keep a resume point that an earlier retry has not used yet: a retry that fails
      // before metadata arrives must not reset it to the reloaded element's 0.
      if (resumeAt === 0) resumeAt = time;
      try {
        element.load();
      } catch {
        // play() below reports the failure.
      }
    }
    wantsPlay = true;
    setStatus("loading");
    resumeContext();
    const id = ++attemptSeq;
    let attempt: Promise<void> | undefined;
    try {
      attempt = element.play();
    } catch {
      attempt = Promise.reject(new Error("play() unavailable"));
    }
    attempt?.catch((reason: unknown) => {
      // A pause() or load() interrupting play() rejects with AbortError: not a failure.
      if (isAbort(reason)) return;
      if (id !== attemptSeq || !wantsPlay) return;
      fail();
    });
  }

  function pause(): void {
    wantsPlay = false;
    try {
      audio?.pause();
    } catch {
      // Nothing is playing in environments without media support.
    }
    stopAnalysis();
    setStatus("paused");
  }

  return {
    get playing() {
      return wantsPlay;
    },
    get status() {
      return status;
    },
    get level() {
      return level;
    },
    get volume() {
      return volume;
    },
    get muted() {
      return muted;
    },
    get currentTime() {
      return time;
    },
    get duration() {
      return length;
    },
    get started() {
      return started;
    },
    pluck(stringIndex: number): void {
      if (disposed || !Number.isInteger(stringIndex) || stringIndex < 0) return;
      onset(performance.now());
    },
    setVolume(value: number): void {
      if (disposed || !Number.isFinite(value)) return;
      volume = clampVolume(value);
      if (volume > 0) muted = false;
      applyVolume();
      writeStoredVolume({ volume, muted });
      notify();
    },
    toggleMute(): void {
      if (disposed) return;
      muted = !muted;
      applyVolume();
      writeStoredVolume({ volume, muted });
      notify();
    },
    seek(seconds: number): void {
      if (disposed || !audio || !Number.isFinite(seconds) || !Number.isFinite(audio.duration)) {
        return;
      }
      audio.currentTime = Math.min(audio.duration, Math.max(0, seconds));
      syncClock();
      notify();
    },
    readWaveform(target: Uint8Array): boolean {
      if (!analyser) return false;
      analyser.getByteTimeDomainData(target as Uint8Array<ArrayBuffer>);
      return true;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    toggle(): void {
      if (disposed) return;
      if (wantsPlay) {
        pause();
      } else {
        started = true;
        play();
      }
    },
    dispose(): void {
      disposed = true;
      wantsPlay = false;
      stopAnalysis();
      clearStallWatch();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      context?.removeEventListener?.("statechange", resumeContext);
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute("src");
          audio.load(); // drops the buffered track
        } catch {
          // Environments without media support have nothing to release.
        }
        audio = null;
      }
      void context?.close().catch(() => undefined);
      context = null;
      analyser = null;
      gain = null;
      listeners.clear();
    },
  };
}
