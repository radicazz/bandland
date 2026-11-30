export const locales = ["en", "af"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "bandland-locale";

export type Translations = {
  meta: {
    /** Default document title (home page). */
    title: string;
    description: string;
  };
  nav: {
    explore: string;
    home: string;
    merch: string;
    shows: string;
    language: string;
    socials: string;
  };
  home: {
    latestReleaseTitle: string;
    latestReleaseDescription: string;
    latestReleaseCta: string;
    loadReleasePlayer: string;
    nextShowLabel: string;
    allShowsCta: string;
    /** Zine home page. */
    releaseKicker: string;
    tickets: string;
    noShowsTitle: string;
    noShowsDescription: string;
    /** Shown in the next-show panel when the show list could not be read. */
    showsErrorTitle: string;
    showsErrorDescription: string;
    photosLabel: string;
    merchTitle: string;
    allMerchCta: string;
    linksTitle: string;
    featuredTrackLabel: string;
    photos: {
      guitarist: string;
      guitarAndBass: string;
      drummer: string;
    };
    track: {
      play: string;
      pause: string;
      /** Status line under Play; `{track}` is the song title. */
      trackIdle: string;
      trackLoading: string;
      trackPlaying: string;
      trackError: string;
    };
  };
  shows: {
    title: string;
    upcomingTitle: string;
    pastTitle: string;
    pastShow: string;
    introPrefix: string;
    introSuffix: string;
    empty: string;
    tickets: string;
    timeFrameLabel: string;
    ticketPriceGuideTitle: string;
    ticketPriceGuideOnline: string;
    ticketPriceGuideDoor: string;
    ticketPriceGuideFallbackNote: string;
    onlinePriceLabel: string;
    doorPriceLabel: string;
    nextShowBadge: string;
    addToCalendar: string;
    showOlder: string;
    hideOlder: string;
    /** There are past dates but nothing upcoming. */
    noUpcoming: string;
    /** "{venue}" is replaced with the venue name. */
    posterAlt: string;
  };
  merch: {
    title: string;
    introPrefix: string;
    introSuffix: string;
    empty: string;
    view: string;
    badgeNew: string;
    badgeSoldOut: string;
  };
  footer: {
    tagline: string;
    booking: string;
  };
  common: {
    skipToContent: string;
    openMenu: string;
    closeMenu: string;
    opensInNewTab: string;
    loading: string;
  };
  player: {
    region: string;
    play: string;
    pause: string;
    mute: string;
    unmute: string;
    volume: string;
    seek: string;
    close: string;
    /** "{current}" and "{total}" are replaced with formatted times. */
    position: string;
    loading: string;
    error: string;
  };
  notFound: {
    title: string;
    description: string;
  };
  errors: {
    general: { title: string; description: string };
    shows: { title: string; description: string };
    merch: { title: string; description: string };
    retry: string;
    home: string;
    reference: string;
  };
};

export const translations: Record<Locale, Translations> = {
  en: {
    meta: {
      title: "schmät - Skollie Afrikaans Band",
      description: "Music, live shows, and merch from schmät.",
    },
    nav: {
      explore: "Explore",
      home: "Home",
      merch: "Merch",
      shows: "Shows",
      language: "Language",
      socials: "Socials",
    },
    home: {
      latestReleaseTitle: "Newest release",
      latestReleaseDescription: "Out now.",
      latestReleaseCta: "Listen",
      loadReleasePlayer: "Load {provider} player",
      nextShowLabel: "Next show",
      allShowsCta: "All shows",
      releaseKicker: "Release",
      tickets: "Tickets",
      noShowsTitle: "No shows announced",
      noShowsDescription: "New dates land on the shows page first.",
      showsErrorTitle: "Shows didn't load",
      showsErrorDescription: "We couldn't reach the show list. Check the shows page in a moment.",
      photosLabel: "Live photos",
      merchTitle: "Merch",
      allMerchCta: "All merch",
      linksTitle: "Find us",
      featuredTrackLabel: "Featured track",
      photos: {
        guitarist:
          "schmät's guitarist headbanging mid-song, hair flying, picking hand on the strings",
        guitarAndBass:
          "schmät's guitarist and bassist playing on a dark stage, the bass headstock in the foreground",
        drummer: "schmät's drummer singing behind the kit, one stick raised",
      },
      track: {
        play: "Play",
        pause: "Pause",
        trackIdle: "Song: {track}",
        trackLoading: "Loading {track}…",
        trackPlaying: "Now playing: {track}",
        trackError: "{track} didn't load. Press play to try again.",
      },
    },
    shows: {
      title: "Shows",
      upcomingTitle: "Upcoming",
      pastTitle: "Past dates",
      pastShow: "Past show",
      introPrefix: "Live dates and ticket links.",
      introSuffix: "",
      empty: "No dates announced yet.",
      tickets: "Tickets",
      timeFrameLabel: "Time frame",
      ticketPriceGuideTitle: "Ticket prices",
      ticketPriceGuideOnline: "Online price",
      ticketPriceGuideDoor: "At-door price",
      ticketPriceGuideFallbackNote: "Prices are per show. Online and door prices can differ.",
      onlinePriceLabel: "Online",
      doorPriceLabel: "Door",
      nextShowBadge: "Next show",
      addToCalendar: "Add to calendar",
      showOlder: "Show older shows ({count})",
      hideOlder: "Hide older shows",
      noUpcoming: "No upcoming dates right now.",
      posterAlt: "{venue} show poster",
    },
    merch: {
      title: "Merch",
      introPrefix: "Merch from the band. Orders go through the store.",
      introSuffix: "",
      empty: "Storefront coming soon.",
      view: "Buy",
      badgeNew: "New",
      badgeSoldOut: "Sold out",
    },
    footer: {
      tagline: "Loud guitars. Afrikaans lyrics. Skollie spirit.",
      booking: "Booking & press",
    },
    common: {
      skipToContent: "Skip to content",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      opensInNewTab: "opens in a new tab",
      loading: "Loading",
    },
    player: {
      region: "Music player",
      play: "Play",
      pause: "Pause",
      mute: "Mute",
      unmute: "Unmute",
      volume: "Volume",
      seek: "Seek",
      close: "Close player",
      position: "{current} of {total}",
      loading: "Loading…",
      error: "The song didn't load. Press play to try again.",
    },
    notFound: {
      title: "Page not found",
      description: "That page isn't here. It may have moved, or the link is wrong.",
    },
    errors: {
      general: {
        title: "This page didn't load",
        description: "Something broke on our side. Try again, or head back to the home page.",
      },
      shows: {
        title: "The shows didn't load",
        description: "We couldn't reach the show list. Try again in a moment.",
      },
      merch: {
        title: "The merch didn't load",
        description: "We couldn't reach the merch list. Try again in a moment.",
      },
      retry: "Try again",
      home: "Back to home",
      reference: "Error ID",
    },
  },
  af: {
    meta: {
      title: "schmät - Skollie Afrikaanse orkes",
      description: "Musiek, live vertonings en merch van schmät.",
    },
    nav: {
      explore: "Verken",
      home: "Tuis",
      merch: "Merch",
      shows: "Vertonings",
      language: "Taal",
      socials: "Sosiaal",
    },
    home: {
      latestReleaseTitle: "Nuutste vrystelling",
      latestReleaseDescription: "Nou beskikbaar.",
      latestReleaseCta: "Luister",
      loadReleasePlayer: "Laai {provider}-speler",
      nextShowLabel: "Volgende vertoning",
      allShowsCta: "Alle vertonings",
      releaseKicker: "Vrystelling",
      tickets: "Kaartjies",
      noShowsTitle: "Geen vertonings aangekondig nie",
      noShowsDescription: "Nuwe datums verskyn eerste op die vertonings-blad.",
      showsErrorTitle: "Vertonings wou nie laai nie",
      showsErrorDescription:
        "Ons kon nie die vertoningslys bereik nie. Kyk weer oor 'n oomblik op die vertonings-blad.",
      photosLabel: "Live foto's",
      merchTitle: "Merch",
      allMerchCta: "Alle merch",
      linksTitle: "Kry ons",
      featuredTrackLabel: "Uitgesoekte liedjie",
      photos: {
        guitarist:
          "schmät se kitaarspeler wat hare swaai, middel in 'n liedjie, met sy hand op die snare",
        guitarAndBass:
          "schmät se kitaarspeler en baskitaarspeler op 'n donker verhoog, met die baskop voor",
        drummer: "schmät se tromspeler wat agter die tromstel sing, een stok in die lug",
      },
      track: {
        play: "Speel",
        pause: "Onderbreek",
        trackIdle: "Liedjie: {track}",
        trackLoading: "Laai {track}…",
        trackPlaying: "Speel nou: {track}",
        trackError: "{track} wou nie laai nie. Druk speel om weer te probeer.",
      },
    },
    shows: {
      title: "Vertonings",
      upcomingTitle: "Komende",
      pastTitle: "Verlede datums",
      pastShow: "Vorige vertoning",
      introPrefix: "Live datums en kaartjie-skakels.",
      introSuffix: "",
      empty: "Nog geen datums aangekondig nie.",
      tickets: "Kaartjies",
      timeFrameLabel: "Tydgleuf",
      ticketPriceGuideTitle: "Kaartjiepryse",
      ticketPriceGuideOnline: "Aanlyn prys",
      ticketPriceGuideDoor: "By-die-deur prys",
      ticketPriceGuideFallbackNote: "Pryse is per vertoning. Aanlyn- en deurpryse kan verskil.",
      onlinePriceLabel: "Aanlyn",
      doorPriceLabel: "Deur",
      nextShowBadge: "Volgende vertoning",
      addToCalendar: "Voeg by kalender",
      showOlder: "Wys ouer vertonings ({count})",
      hideOlder: "Versteek ouer vertonings",
      noUpcoming: "Geen komende datums op die oomblik nie.",
      posterAlt: "{venue} vertoningsplakkaat",
    },
    merch: {
      title: "Merch",
      introPrefix: "Merch van die orkes. Bestellings gaan deur die winkel.",
      introSuffix: "",
      empty: "Winkelblad kom binnekort.",
      view: "Koop",
      badgeNew: "Nuut",
      badgeSoldOut: "Uitverkoop",
    },
    footer: {
      tagline: "Harde kitare. Afrikaanse lirieke. Skollie-gees.",
      booking: "Besprekings & pers",
    },
    common: {
      skipToContent: "Spring na inhoud",
      openMenu: "Maak kieslys oop",
      closeMenu: "Maak kieslys toe",
      opensInNewTab: "maak in 'n nuwe oortjie oop",
      loading: "Laai",
    },
    player: {
      region: "Musiekspeler",
      play: "Speel",
      pause: "Onderbreek",
      mute: "Demp",
      unmute: "Ontdemp",
      volume: "Volume",
      seek: "Soek",
      close: "Maak speler toe",
      position: "{current} van {total}",
      loading: "Laai…",
      error: "Die liedjie wou nie laai nie. Druk speel om weer te probeer.",
    },
    notFound: {
      title: "Bladsy nie gevind nie",
      description:
        "Daardie bladsy is nie hier nie. Dit is dalk geskuif, of die skakel is verkeerd.",
    },
    errors: {
      general: {
        title: "Hierdie bladsy het nie gelaai nie",
        description: "Iets het aan ons kant gebreek. Probeer weer, of gaan terug na die tuisblad.",
      },
      shows: {
        title: "Die vertonings het nie gelaai nie",
        description: "Ons kon nie die vertoningslys bereik nie. Probeer weer oor 'n oomblik.",
      },
      merch: {
        title: "Die merch het nie gelaai nie",
        description: "Ons kon nie die merch-lys bereik nie. Probeer weer oor 'n oomblik.",
      },
      retry: "Probeer weer",
      home: "Terug na tuis",
      reference: "Fout-ID",
    },
  },
};

export function isLocale(value: string | undefined): value is Locale {
  return value === "en" || value === "af";
}
