import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./SiteHeader";
import { translations } from "@/i18n/translations";

const nav = vi.hoisted(() => ({
  pathname: "/",
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh }),
  usePathname: () => nav.pathname,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  nav.pathname = "/";
  nav.refresh.mockReset();
  document.cookie = "";
  document.body.style.overflow = "";
  vi.spyOn(window, "matchMedia").mockReturnValue({
    ...window.matchMedia("(max-width: 1023px)"),
    matches: true,
  });
});

describe("SiteHeader", () => {
  it("opens and closes the menu via button, escape, and outside press", () => {
    render(<SiteHeader locale="en" labels={translations.en} />);

    const menuButton = screen.getByRole("button", { name: /open menu/i });
    const homeLink = screen
      .getAllByText(translations.en.nav.home)
      .map((element) => element.closest("a"))
      .find((link) => link?.closest("[aria-hidden]")) as HTMLAnchorElement;

    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(homeLink.closest("[inert]")).not.toBeNull();

    fireEvent.click(menuButton);

    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    expect(menuButton).toHaveAccessibleName(/close menu/i);
    expect(homeLink.closest("[inert]")).toBeNull();
    expect(document.body.style.overflow).toBe("hidden");

    homeLink.focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(homeLink.closest("[inert]")).not.toBeNull();
    expect(menuButton).toHaveFocus();

    fireEvent.click(menuButton);
    fireEvent.pointerDown(document.body);
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the menu when the route changes", async () => {
    const { rerender } = render(<SiteHeader locale="en" labels={translations.en} />);

    const menuButton = screen.getByRole("button", { name: /open menu/i });

    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    nav.pathname = "/shows";
    rerender(<SiteHeader locale="en" labels={translations.en} />);

    await waitFor(() => {
      expect(menuButton).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("makes the page inert while the menu is open and restores focus on the current page", () => {
    render(
      <>
        <SiteHeader locale="en" labels={translations.en} />
        <main>Page content</main>
      </>,
    );
    const opener = screen.getByRole("button", { name: /open menu/i });
    const main = screen.getByRole("main");
    fireEvent.click(opener);
    expect(main).toHaveAttribute("inert");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Home" }));
    expect(main).not.toHaveAttribute("inert");
    expect(opener).toHaveFocus();
  });

  it("moves focus to the page content when a menu link opens another page", () => {
    render(
      <>
        <SiteHeader locale="en" labels={translations.en} />
        <main id="content" tabIndex={-1}>
          Page content
        </main>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /open menu/i }));
    const shows = within(screen.getByRole("dialog")).getByRole("link", { name: "Shows" });
    shows.focus();
    fireEvent.click(shows);
    expect(screen.getByRole("main")).toHaveFocus();
    expect(document.body).not.toHaveFocus();
  });

  it("moves focus out of the menu when the route changes under it", async () => {
    // A fresh element each time, so the rerender reads the new pathname.
    const view = () => (
      <>
        <SiteHeader locale="en" labels={translations.en} />
        <main id="content" tabIndex={-1}>
          Page content
        </main>
      </>
    );
    const { rerender } = render(view());
    fireEvent.click(screen.getByRole("button", { name: /open menu/i }));
    within(screen.getByRole("dialog")).getByRole("link", { name: "Merch" }).focus();
    nav.pathname = "/merch";
    rerender(view());
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it("keeps the menu toggle live while open so one press closes it", () => {
    render(
      <>
        <SiteHeader locale="en" labels={translations.en} />
        <main>Page content</main>
      </>,
    );
    const toggle = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(toggle);
    // An inert toggle lets the tap fall through: the outside press closes the menu, then the
    // click lands on the re-enabled toggle and reopens it. jsdom ignores inert, so assert it.
    expect(toggle.closest("[inert]")).toBeNull();
    expect(screen.getByRole("main")).toHaveAttribute("inert");

    fireEvent.pointerDown(toggle);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(screen.getByRole("main")).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
  });

  it("marks the current page in the desktop nav and the active language", () => {
    nav.pathname = "/shows/";
    render(<SiteHeader locale="af" labels={translations.af} />);
    const desktopNav = screen
      .getAllByRole("navigation", { name: translations.af.nav.explore })
      .find((element) => !element.closest("[aria-hidden]")) as HTMLElement;
    const links = within(desktopNav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Tuis", "Vertonings", "Merch"]);
    expect(within(desktopNav).getByRole("link", { name: "Vertonings" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(desktopNav).getByRole("link", { name: "Tuis" })).not.toHaveAttribute(
      "aria-current",
    );
    const afrikaans = screen.getByRole("button", { name: "AFR Afrikaans" });
    const english = screen.getByRole("button", { name: "ENG English" });
    expect(afrikaans).toHaveAttribute("aria-pressed", "true");
    expect(afrikaans).toHaveAttribute("lang", "af");
    expect(english).toHaveAttribute("aria-pressed", "false");
    expect(english).toHaveAttribute("lang", "en");
  });

  it("lists socials in the mobile menu with new-tab labels", () => {
    render(
      <SiteHeader
        locale="en"
        labels={translations.en}
        socials={[{ label: "Spotify", href: "https://open.spotify.com/artist/x" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /open menu/i }));
    expect(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: "Spotify (opens in a new tab)",
      }),
    ).toHaveAttribute("target", "_blank");
  });

  it("does not change the locale when the active language is pressed", () => {
    render(<SiteHeader locale="en" labels={translations.en} />);
    fireEvent.click(screen.getByRole("button", { name: "ENG English" }));
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it("updates locale cookie and refreshes the route", () => {
    render(<SiteHeader locale="en" labels={translations.en} />);

    fireEvent.click(screen.getByRole("button", { name: "AFR Afrikaans" }));

    expect(document.cookie).toContain("bandland-locale=af");
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("closes the compact menu and restores scrolling when resizing to desktop", () => {
    document.body.style.overflow = "auto";
    render(<SiteHeader locale="af" labels={translations.af} />);
    const button = screen.getByRole("button", { name: /Maak kieslys oop/i });
    fireEvent.click(button);
    expect(document.body.style.overflow).toBe("hidden");
    const query = vi.mocked(window.matchMedia).mock.results[0]?.value as MediaQueryList;
    const listener = vi.mocked(query.addEventListener).mock.calls[0]?.[1];
    act(() => {
      if (typeof listener === "function")
        listener.call(query, { matches: false } as MediaQueryListEvent);
    });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(document.body.style.overflow).toBe("auto");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("contains keyboard focus and returns it to the opener when closed", async () => {
    render(<SiteHeader locale="en" labels={translations.en} />);
    const opener = screen.getByRole("button", { name: /open menu/i });
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Close menu" });
    await waitFor(() => expect(close).toHaveFocus());
    const links = within(dialog).getAllByRole("link");
    const last = links.at(-1);
    close.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(opener).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });
});
