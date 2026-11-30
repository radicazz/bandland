import { describe, expect, it, vi } from "vitest";

import { createPlaybackHost } from "./PlaybackProvider";
import { createSimulatedPlayback } from "./playback";

describe("playback host", () => {
  it("disposes an injected driver when its provider unmounts", () => {
    const driver = createSimulatedPlayback();
    const dispose = vi.spyOn(driver, "dispose");
    const host = createPlaybackHost(() => driver);
    const detach = host.attach();
    host.toggle();
    detach();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(host.playing).toBe(false);
  });

  it("keeps a persistent driver playing through an unmount and remount (language switch)", () => {
    const driver = createSimulatedPlayback();
    const dispose = vi.spyOn(driver, "dispose");
    const factory = vi.fn(() => driver);
    const host = createPlaybackHost(factory, { persistent: true });

    const detachEnglishLayout = host.attach();
    host.toggle();
    expect(host.playing).toBe(true);

    // Switching language remounts the [locale] root layout: the old provider detaches and
    // the new one attaches to the same host.
    detachEnglishLayout();
    const detachAfrikaansLayout = host.attach();

    expect(factory).toHaveBeenCalledTimes(1);
    expect(dispose).not.toHaveBeenCalled();
    expect(host.playing).toBe(true);
    expect(host.started).toBe(true);

    const listener = vi.fn();
    host.subscribe(listener);
    host.toggle();
    expect(listener).toHaveBeenCalled();
    expect(host.playing).toBe(false);
    detachAfrikaansLayout();
    driver.dispose();
  });
});
