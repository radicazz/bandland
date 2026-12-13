# Bandland — Agent Guidelines

Band landing page for schmät with a **photocopied punk zine aesthetic**: cream paper, black ink, one hard red, torn paper, halftone band photos and a blackletter wordmark. It is music-first and fans-first: play the track, then the latest release, the next show and tickets. `/admin` uses the same theme. `DESIGN.md` holds the full design rationale and the contrast table.

## Start Here

- **Verify:** `npm run check` runs format, lint, typecheck and every test (CI also builds). Run it before calling work done; add `npm run build` when routing, `next.config.ts`, metadata or layouts change. `npm run format` fixes formatting.
- **One test file:** `npx vitest run src/lib/shows.test.ts`. Tests sit next to the code (`*.test.ts(x)`); page-level tests are in `src/__tests__/`.
- **Run the site without Vercel credentials:** `npm run dev:sample` serves built-in, read-only sample content (`src/lib/sample-content.ts`) with relative show dates, so the next show, past shows and merch all render. Admin saves and uploads are refused, as on Preview. It is ignored on Production and Preview deployments. With `npx vercel env pull .env.local`, `npm run dev` uses the real `development` namespace instead.
- **Admin locally:** needs `ADMIN_PASSWORD_HASH` and `AUTH_SECRET` (`npm run auth:generate`). The login rate limit is skipped off Vercel.
- **Rules are tests:** `src/project-rules.test.ts` enforces the design rules in this file: every token documented here and in `DESIGN.md`, the contrast table recomputed, no literal colours in `src/components/`, the theme-colour mirrors, photo and share-image budgets, and every public page in the sitemap. If it fails, fix the code, or change the doc and the rule together.
- **Next.js 16:** read the version-matched docs in `node_modules/next/dist/docs/` before writing Next code (see the managed block at the end).
- **Public routes are rewritten:** pages live in `src/app/public-pages/[locale]/` and are served at `/`, `/shows`, `/merch` and `/af/...` by rewrites in `next.config.ts`. See [Pages](#pages-app-router).
- **Safety:** never print `.env.local` (it holds live Blob tokens). Do not run admin mutations against a real store unless asked. Commit only when asked.

## Design Tokens

These live in `src/app/globals.css`. The raw tokens are exposed as Tailwind colours (`bg-paper`, `text-ink`, `bg-red`, ...).

| Token        | Value     | Use                                    |
| ------------ | --------- | -------------------------------------- |
| `--paper`    | `#f1e8d4` | Page background                        |
| `--paper-2`  | `#e6dbc2` | Surfaces, muted text on red            |
| `--paper-3`  | `#d9ccb0` | Cards, fret wires                      |
| `--ink`      | `#111010` | Text, rules, ink panels                |
| `--ink-2`    | `#3a3631` | Secondary text on paper                |
| `--ink-3`    | `#5a544b` | Metadata text on paper                 |
| `--red`      | `#c0151c` | The single accent: actions, red panels |
| `--red-deep` | `#8e0f15` | Hover/pressed red                      |

Most components use the semantic aliases: `--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--text-dim`, `--highlight` and `--focus`. Their Tailwind utilities are `bg-bg`, `text-text-muted`, `border-border` and so on. On paper they map to paper, paper-2, paper-3, an ink mix, ink, ink-2, ink-3, red and ink. The panel classes re-point them.

Contrast was computed, not eyeballed. Ink/paper is 15.59:1. Paper/red and red/paper are 5.12:1. Red/paper-2 is 4.54:1. Ink-3/paper-2 is 5.45:1. Red/ink is 3.04:1, which is enough for UI boundaries only.

Rules:

- Never hardcode colours in components; use tokens only.
- Use one accent: red. Text on red is paper, never ink. Red is never text on ink.
- Prefer translucent overlays (`color-mix` with tokens) over new colours.
- Maintain WCAG AA as a minimum, and recompute the ratios in `DESIGN.md` if a token changes.
- Admin uses the same paper theme and zine buttons, kickers and headlines as the public pages. Keep it calm for form work: no torn edges, tilts or halftone around inputs.

## Zine Kit

These classes are in `globals.css` ("Zine kit"). They are CSS/SVG only, use no raster textures, keep their data URIs alpha-only and do not animate.

- `.paper-grain`: ink specks and mottling over the element's fill.
- `.panel-paper`, `.panel-red`, `.panel-ink`: coloured blocks that re-point the semantic tokens and `--focus` for their contents.
- `.torn-top`, `.torn-bottom`, `.torn-diag`: torn edges, painted on a `::before` from `--fill`, so children and focus rings are not clipped.
  - Fill them with a panel class or `--fill`, never `bg-*`.
  - Pad the torn side by about 1rem.
- `.halftone` (and `.halftone-red` duotone): goes on an image wrapper and gives a greyscale image with an ink dot screen.
- `.photo-frame` (with `.tilt-left`, `.tilt-right` or `.tilt-none`): goes on an image wrapper and gives a taped, tilted photo with a paper border.
- `.wordmark`: the blackletter band name.
- `.headline`, `.headline-italic`: a heavy, tight Geist headline. The italic variant is a synthetic oblique.
- `.kicker`: a small tracked-caps label ("RELEASE").
- `.btn-zine`, `.btn-zine-red`: square bordered buttons, either paper with ink or red with paper.
- `.fret-strip`: a decorative fretboard band. Always use it as `aria-hidden="true"`.

`.panel` (a paper card with an ink border and hard shadow, used by admin), `.menu-scroll`, `.player-bar` and `.player-range` are the other shared classes.

## Typography

- **Sans**: Geist (variable) for headings and body. Body copy is sentence case. Big headlines use `.headline`.
- **Kicker**: the tracked all-caps `.kicker` label is allowed as a zine label. Keep it to one or two words; it is not for headings or body.
- **Brand**: Grenze Gotisch (blackletter, `--font-bandland-gothic`) for the wordmark only. Never use it for headings or body.
- **Mono**: Geist Mono for code and technical content.
- Use tabular numbers for dates, times and prices.

## Photos

- Use real band photos only. Never use generated imagery.
- `public/photos/` holds black-and-white, halftoned, grainy versions of `public/slideshow/01..03-hero.jpg`, in `-wide` (1200px) and `-tall` (640x960) crops, plus `01-guitar-bass-square` (900x900). Only the crops the pages use are kept:
  - `01-guitar-bass`: guitarist and red-haired bassist, bass neck in the foreground.
  - `02-guitarist`: headbanging guitarist, the guitar-in-hand hero shot.
  - `03-drummer`: drummer singing at the kit.
- The originals in `public/slideshow/` stay untouched as the photo sources.
- The link preview image is `src/app/opengraph-image.jpg` (with `opengraph-image.alt.txt`). It is rendered from `scripts/share-card.html`, which uses the site stylesheets and photos; re-render it with `npm run share-card` when the look changes.
- To make new versions, use ImageMagick: Rec709 grayscale, sigmoidal contrast 7x45%, a 22% blend of an `h6x6o` ordered-dither halftone, and Gaussian noise. Export WebP at quality 68-70, at most 200 KB.

## Tech Stack (Current)

- Next.js 16 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS 4 (inline theme config in globals.css)
- Zod 4 for content schemas
- Vitest 5 + React Testing Library
- Fonts via `next/font/google` (Geist, Geist_Mono, Grenze_Gotisch)
- No WebGL or 3D libraries; textures are CSS/SVG

## Current Features

- **Home** (`src/components/home/HomeZine.tsx`, a server component) is a static zine collage:
  - Hero: blackletter wordmark, tagline, Play with a live waveform (`HeroPlayer`), torn red paper with the guitarist photo and a taped second photo, and a fret strip along the bottom.
  - Panel row: a red release panel (title, RELEASE kicker, Listen, the Spotify embed loaded automatically or a click-to-load Apple Music embed via `ReleasePlayer`, a red halftone photo), then a 2x2 grid of taped photos and an ink torn panel with the next show's venue, date/city, All shows and Tickets. On md+ the photos sit left of the show panel; on phones the show comes before the photos.
  - Merch preview (up to three items, skipped when empty) and a "Find us" block with the socials.
  - Admin widget order and visibility decide the blocks. `release` and `nextShow` share the panel row and keep their relative order (the built-in default is release, next show, merch, so the release panel is on the left); `merch` is its own block. The photo grid stays even when both panel widgets are off. The widget `width` setting is preserved for older data but not used.
- **Play.** The Play button plays `site.featuredTrack` ("Engel uit die Hemel", `public/audio/engel-uit-die-hemel.mp3`) through `createAudioPlayback` in `src/components/player/playback.ts`.
  - The file is only requested on the first press.
  - A Web Audio analyser turns the low end into a playback envelope that drives the waveforms, with a fixed-tempo pulse when Web Audio is unavailable.
  - A status line covers idle, loading, playing and load errors.
  - `PlaybackProvider` lives in the root layout, so the track keeps playing across client-side navigation and in a background tab. Loading the click-to-load Apple Music embed pauses it.
- **Player bar.** Once Play has been pressed, a persistent player bar (`src/components/player/PlayerBar.tsx`) sits fixed along the bottom of every public page (not `/admin`).
  - It has play/pause, title, live waveform, seek, time, mute, volume and close.
  - It sets `--player-clear` to its height, which the footer pads by.
  - Closing it pauses the track. Navigating to `/admin` also pauses it.
  - Volume and mute persist in `localStorage` (`bandland-volume`). They go through a `GainNode` when Web Audio exists, otherwise through the audio element.
  - The bar shows loading and error status in a polite live region (silent while the hero `PlayButton` is mounted), and sets Media Session metadata and controls.
  - The audio context is resumed after interruptions; a 20 second stall watchdog ends a stuck load, and retrying keeps the position.
  - `--player-clear` is set on `<html>`, which also uses it for scroll padding.
  - `createSimulatedPlayback` stays for tests (`PlaybackProvider` takes a `createDriver` prop).
- **Header and footer.** The header has a `Home` text link, Shows, Merch and the ENG / AFR toggle (active language red), with a thin ink rule under it and a menu on mobile. The footer is a torn ink panel with the wordmark, tagline, booking email, socials and the Admin link. Socials live in the footer, the mobile menu and the home "Find us" block.
- **Shows and merch.** The Shows and Merch pages read JSON documents from a private Vercel Blob store and render as zine pages; storage errors show the zine error state.
- **Admin.** The admin panel at `/admin` manages shows, merch and site settings: home widget order and visibility, latest release, footer and socials.
- **Locales.** The header toggle navigates between the English and Afrikaans URLs. Translations are in `src/i18n/translations.ts`.
- **Fonts.** `next/font` variables (`--font-geist-sans`, `--font-geist-mono`, `--font-bandland-gothic`) are set on `<html>`, because the Tailwind theme resolves `--font-sans` at `:root`.

## Content System

Location: private Vercel Blob objects under `content/{production|development}/`

Shows (`shows.json`)

```ts
{
  id: string,          // uuid
  date: string,        // ISO 8601 with timezone
  hasHappened?: boolean, // the admin's manual tick only; never derived or saved from the date
                         // (moving a ticked show to an upcoming date clears it: legacy cleanup in updateShowAction)
  timeFrame?: string,
  venue: string,
  city: string,
  price?: string,
  priceOnline?: string,
  priceDoor?: string,
  ticketUrl?: string,
  imageUrl?: string,
  createdAt: string,
  updatedAt: string
}
```

Merch (`merch.json`)

```ts
{
  id: string,          // uuid
  name: string,
  description?: string,
  price: string,
  href: string,        // https URL required
  badge?: "new" | "sold-out", // sold-out replaces the Buy button
  imageUrl?: string,
  createdAt: string,
  updatedAt: string
}
```

Site settings (`settings.json`, falls back to built-in defaults when missing)

```ts
{
  hero: { tagline?: string },
  widgets: Array<{ id: "nextShow" | "release" | "merch", enabled: boolean, width: "half" | "full" }>, // array order = home page order
  release: { title: string, description?: string, href: string, embedUrl?: string },
  footer: { tagline?: string, contactEmail: string },
  socials: Array<{ label: "Instagram" | "Spotify" | "Apple Music" | "TikTok" | "YouTube" | "Linktree", href: string }>,
  updatedAt?: string   // stamped on each admin save
}
```

Read via `src/content/settings.ts`, cached with tag `settings`. The public layout uses `loadSiteSettings()`, which throws on storage errors on purpose, so a failed background regeneration keeps the last good page; a failure on an uncached first render shows the themed, bilingual `src/app/global-error.tsx`. Admin uses `getSiteSettings()`, which falls back to the built-in defaults. Edit it at `/admin/settings`.

Admin audit (`admin-audit.json`, capped at 100 entries)

```ts
{
  id: string,          // uuid
  actor: string,
  action: "create" | "update" | "delete",
  entity: "shows" | "merch" | "settings",
  entityId: string,    // uuid
  createdAt: string,
  details?: string
}
```

Validation: runtime via Zod schemas in `src/content/schema.ts`

- All stored links are https only. Reads go through `src/content/stored.ts`, which drops legacy non-https optional links, repairs settings field by field, and hides (but preserves in storage) records that are still invalid.
- Settings audit entries keep `{before, after}` in `details`.
- A show stays upcoming until 04:00 Africa/Johannesburg time on the day after it starts. Always resolve status with `getResolvedHasHappened` (`src/lib/shows.ts`).
- Admin edit forms post a hidden `version` (the record's `updatedAt`); stale saves are rejected.
- Content cache keys carry a version suffix (`shows-data-v2`). Bump it when a schema changes.

## I18n

- Locales: `en`, `af`
- Copy lives in `src/i18n/translations.ts`
- English uses unprefixed public URLs. Afrikaans uses `/af`. Each URL has a fixed language and is prerendered when the content store is configured.
- The `bandland-locale` cookie stores the language preference for admin navigation.

## Site Config

Location: `src/config/site.ts`

```ts
{
  name: string,
  description: string,
  latestRelease: { title: string, href: string, spotifyEmbedUrl: string },
  featuredTrack: { title: string, src: string },
  contactEmail: string,
  socials: Array<{ label: string, href: string }>
}
```

## Component Architecture

- `Container`: a max-w-6xl wrapper with padding.
- `SiteHeader`: nav and the locale toggle; the mobile menu adds socials.
- `SiteFooter`: wordmark, tagline, booking email, socials, copyright and the Admin link.
- `JsonLd` + `structuredData.ts`: `MusicGroup` on home and a `MusicEvent` per upcoming show.
- `LoadingState`: translated loading fallback for route `loading.tsx` files.
- `player/mediaSession`, `player/statusAnnouncer`: system media controls and one-announcement-at-a-time status.
- `home/HomeZine`: the home page (server component). `home/HeroPlayer` (Play + waveform) and `home/ReleasePlayer` (release embed) are its client islands; `home/home.module.css` holds its torn-photo, torn-panel and marker styles.
- `player/playback`, `player/PlaybackProvider`, `player/PlayButton`: the music path (audio element, analyser envelope, context and the Play button).
- `player/PlayerBar` and `player/Waveform`: the site-wide player bar, rendered by the root layout. It is client-only and hidden until Play is first pressed. The waveform draws on a 2D canvas only while playing.
- `PageSection` / `PageIntro`: shared public-page layout and headings.
- `ShowCard`, `MerchCard`, `ContentImage`, `SocialLinks`, `ErrorState` (+ `ErrorMessagesProvider`): shared public building blocks.
- Admin components are in `src/components/admin/`.

Pattern: simple, functional components; client JS isolated to interactive features.

## Pages (App Router)

Public pages are static per language. They live in `src/app/public-pages/[locale]/` (layout, `page.tsx`, `shows/`, `merch/`). `next.config.ts` rewrites each public URL (`/shows`, `/af/shows`) to its internal path (`/public-pages/en/shows`) and permanently redirects the internal paths and `/en/...` back. `PUBLIC_PATHS` in `src/i18n/routing.ts` drives both. During prerendering `usePathname()` returns the internal path; `splitLocalePath` maps it back, so use it rather than comparing pathnames directly. The layout's `revalidate = 900` keeps the next show current; admin saves call `revalidateContent` in `src/lib/admin-actions.ts`.

- `/`: home, the zine collage (see Current Features).
- `/shows`: show list with ticket links.
- `/merch`: merch grid with external links.
- `global-not-found.tsx` is the themed, bilingual 404, and `global-error.tsx` the themed, bilingual root-layout error page. Public error boundaries use Next's `retry`. `/admin` has its own English layout (`lang="en"`, noindex), error and not-found pages.
- `/admin`: admin login and protected CRUD routes (`/admin/settings` for site settings). It is linked from the footer and uses the site theme.

SEO:

- `src/app/manifest.ts`, `icon.png`, `apple-icon.png`
- `src/app/sitemap.ts`
- `src/app/robots.ts`
- `src/app/opengraph-image.jpg` (static share image, also used for Twitter cards)

## Accessibility Requirements

- Semantic HTML (proper heading hierarchy, landmarks, button/a tags)
- Skip-to-content link (implemented in layout)
- Keyboard focus visible: a 2px outline in `--focus` with a 3px offset. It is ink on paper and paper on red and ink panels.
- `prefers-reduced-motion` support (implemented in globals.css)
- Proper alt text for images. Decorative images and the fret strip use empty alt or `aria-hidden`.

## Layout System

- Grid: Tailwind responsive grid (md:grid-cols-2, md:grid-cols-3, etc.)
- Breakpoints: Tailwind defaults (sm 640, md 768, lg 1024, xl 1280)
- Spacing: generous whitespace, px-6 containers. Zine blocks can butt up against each other with torn edges instead of gaps.

## Motion Principles

- Keep motion minimal. The zine look is static print: torn edges, tilts and halftone never animate.
- Use colour transitions on hover and focus only.
- Respect `prefers-reduced-motion`; transitions are instant when it is enabled.
- No auto-playing audio. The track only plays after Play is pressed.

## Performance Budget

- Minimal client JS
- Static generation where possible
- Optimise images (next/image). Use the pre-processed `public/photos/` WebPs (each 200 KB or less) instead of filtering large originals.
- Textures are CSS/SVG (feTurbulence data URIs, gradients, clip-paths), never large rasters.
- The share image is a static JPEG under 300 KB
- No WebGL: the old three.js guitar (~242 KB gzip chunk) is gone. `/` loads about 198 KB gzip of JS (Next/React runtime plus the player islands), measured with `gzip -9` over the page's script tags. The hero guitarist photo is the LCP image (`preload`).

## Development Workflow

```bash
npm install          # Node 24, see .nvmrc
npm run dev          # needs .env.local (npx vercel env pull .env.local)
npm run dev:sample   # no credentials: read-only sample content
npm run check        # format:check + lint + typecheck + test
npm run build
npm run format
npm run share-card   # re-render src/app/opengraph-image.jpg (chromium + ImageMagick)
```

## Git Commit Format

- Use Conventional Commits: `feat: ...`, `fix: ...`, `chore: ...`, `refactor: ...`, `test: ...`, `docs: ...`
- Keep the subject short, present tense, and scoped to a single change

## Environment Variables

- `NEXT_PUBLIC_SITE_URL` — canonical site URL (metadata/sitemap)
- `ADMIN_PASSWORD_HASH` — bcrypt hash for admin login
- `AUTH_SECRET` — Auth.js secret
- `CONTENT_BLOB_READ_WRITE_TOKEN` — private content Blob store token
- `MEDIA_BLOB_READ_WRITE_TOKEN` — public uploaded-media Blob store token

Generate auth values with `npm run auth:generate`. Pull Development values with
`npx vercel env pull .env.local`; generated env files are gitignored.

## Adding Content

1. Sign in at `/admin`
2. Create or edit shows and merch
3. Server actions validate content before conditional Blob writes

## Admin Panel Notes

- Admin content and audit records use the private content Blob store
- Uploaded photos go directly from the browser to the public media Blob store. Unreferenced uploads are cleaned up manually after checking both content namespaces
- Preview deployments read production content but cannot mutate or upload
- Local development uses an isolated `development` namespace
- One Vercel Firewall SDK rule rate-limits both admin sign-in entry points before bcrypt
- Server actions enforce Zod validation and optimistic concurrency before writing
- Changing `ADMIN_PASSWORD_HASH` or `AUTH_SECRET` ends existing sessions
- Functions run in Cape Town (`regions` in `vercel.json`); `/photos` and `/audio` are cached for a day, so rename a file when replacing it

## Extending

New components:

- Add to `src/components/`
- Use Tailwind utility classes and the zine kit classes
- Reference design tokens via Tailwind (e.g., `bg-paper`, `text-ink`, `bg-surface`, `text-text-muted`)

New public pages (every public page exists in every language):

1. Add the path to `PUBLIC_PATHS` in `src/i18n/routing.ts`; that adds the rewrites and redirects.
2. Add `src/app/public-pages/[locale]/<name>/page.tsx`. Export `generateMetadata` using `publicPageMetadata(locale, path, ...)` from `src/i18n/metadata.ts`, and read copy through `getTranslations((await params).locale)`.
3. Add its copy to both locales in `src/i18n/translations.ts` (the `Translations` type makes a missing key a type error), and add a nav link in `SiteHeader` if it needs one.
4. Add it to `PAGES` in `src/app/sitemap.ts` (a rule test checks this).
5. If it shows admin-edited content, refresh it in `revalidateContent` in `src/lib/admin-actions.ts`.
6. Add tests to `src/__tests__/pages.test.tsx`, then `npm run check && npm run build`.

New locale: add it to `locales` and `translations` in `src/i18n/translations.ts` and to `OPEN_GRAPH_LOCALES` in `src/i18n/routing.ts`; routing, the sitemap and hreflang follow from `locales`. Three places hardcode the two current languages and need a hand edit: the ENG / AFR toggle in `SiteHeader.tsx`, and the bilingual `global-not-found.tsx` and `global-error.tsx`.

Admin pages go under `src/app/admin/(protected)/`, which checks the session in its layout; every server action must also call `requireAdmin()` and respect `isReadOnlyDeployment()`.

New content types:

- Define Zod schema in `src/content/schema.ts`
- Create loader in `src/content/`
- Add the document to `src/lib/content-store.ts` (private Blob store)

## Key Constraints

- TypeScript strict mode enabled
- No `any` types
- Content must validate via Zod schemas
- All colors via CSS variables
- Accessibility is non-negotiable
- Keep bundle size minimal

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
