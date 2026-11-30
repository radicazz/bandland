export const site = {
  name: "schmät",
  description: "Music, live shows, and merch from schmät.",
  latestRelease: {
    title: "Pappa soek 'n Porsche",
    href: "https://tr.ee/7KaRvTpbLN",
    spotifyEmbedUrl:
      "https://open.spotify.com/embed/track/1ZqBftZCkFF0YOmYaQ7v2c?utm_source=generator&theme=0",
  },

  // The song the Play button on the home page plays (file lives in public/audio).
  featuredTrack: {
    title: "Engel uit die Hemel",
    src: "/audio/engel-uit-die-hemel.mp3",
  },

  // Booking and press fallback when site settings cannot be read.
  contactEmail: "info@schmat.co.za",

  // Fallback socials when site settings cannot be read.
  socials: [
    { label: "Instagram", href: "https://www.instagram.com/schmatorkes/" },
    { label: "Spotify", href: "https://open.spotify.com/artist/6RLhhMPYSX1pCcFUijZi42" },
    { label: "Apple Music", href: "https://music.apple.com/za/artist/schm%C3%A4t/1800555464" },
    { label: "Linktree", href: "https://linktr.ee/Schmat" },
  ],
} as const;
