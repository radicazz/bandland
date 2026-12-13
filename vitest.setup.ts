import "@testing-library/jest-dom/vitest";
import React from "react";
import { vi } from "vitest";

vi.mock("next/headers", () => {
  return {
    cookies: vi.fn(async () => {
      return {
        get: () => undefined,
      };
    }),
  };
});

vi.mock("next/cache", () => {
  return {
    unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  };
});

vi.mock("next/image", () => {
  return {
    default: ({
      fill,
      preload,
      ...props
    }: React.ImgHTMLAttributes<HTMLImageElement> & {
      fill?: boolean;
      preload?: boolean;
    }) => {
      void fill;
      void preload;
      return React.createElement("img", props);
    },
  };
});

vi.mock("next/link", () => {
  return {
    default: ({
      children,
      href,
      onClick,
      ...props
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
      children: React.ReactNode;
      href: string;
    }) => {
      // Like the real Link, a plain left click is a client-side navigation, so jsdom must
      // not attempt (and log) a full document navigation.
      const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !props.target) {
          event.preventDefault();
        }
      };
      return React.createElement("a", { ...props, href, onClick: handleClick }, children);
    },
  };
});

if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) => {
    return {
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } satisfies MediaQueryList;
  };
}
