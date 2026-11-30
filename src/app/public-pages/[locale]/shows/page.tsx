import type { Metadata } from "next";

import { JsonLd } from "@/components/JsonLd";
import { EmptyNotice, PageIntro, PageSection } from "@/components/PageSection";
import { DoorPriceIcon, OnlinePriceIcon, ShowCard } from "@/components/ShowCard";
import { buildMusicEventJsonLd } from "@/components/structuredData";
import { getSiteBaseUrl } from "@/config/embed";
import { getShows } from "@/content/shows";
import { publicPageMetadata } from "@/i18n/metadata";
import { localePath } from "@/i18n/routing";
import { getTranslations } from "@/i18n/server";
import { splitShowsByStatus } from "@/lib/shows";
import type { Locale, Translations } from "@/i18n/translations";
import type { Show } from "@/content/schema";

function ShowListSection({
  heading,
  headingId,
  shows,
  locale,
  labels,
  isPast = false,
  highlightFirst = false,
  collapseAfter,
  newTabLabel,
  emptyMessage,
}: {
  heading: string;
  headingId: string;
  shows: Show[];
  locale: Locale;
  labels: Translations["shows"];
  isPast?: boolean;
  highlightFirst?: boolean;
  collapseAfter?: number;
  newTabLabel: string;
  /** Shown instead of the list when there are no shows. */
  emptyMessage?: string;
}) {
  const visible = collapseAfter === undefined ? shows : shows.slice(0, collapseAfter);
  const hidden = collapseAfter === undefined ? [] : shows.slice(collapseAfter);
  const renderShow = (show: Show, index: number) => (
    <li key={show.id}>
      <ShowCard
        show={show}
        locale={locale}
        labels={labels}
        isPast={isPast}
        isNext={highlightFirst && index === 0}
        newTabLabel={newTabLabel}
        venueAs="h3"
      />
    </li>
  );
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="headline flex items-center gap-4 text-3xl after:h-0.5 after:flex-1 after:bg-text sm:text-4xl"
      >
        {heading}
      </h2>
      {shows.length === 0 && emptyMessage ? (
        <p className="mt-6 border-2 border-dashed border-text p-5 text-lg font-semibold text-text-muted">
          {emptyMessage}
        </p>
      ) : (
        <ul className="mt-6 grid gap-6">{visible.map(renderShow)}</ul>
      )}
      {hidden.length > 0 ? (
        <details className="group mt-6">
          <summary className="btn-zine w-full cursor-pointer list-none sm:w-auto [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">
              {labels.showOlder.replace("{count}", String(hidden.length))}
            </span>
            <span className="hidden group-open:inline">{labels.hideOlder}</span>
          </summary>
          <ul className="mt-6 grid gap-6">{hidden.map(renderShow)}</ul>
        </details>
      ) : null}
    </section>
  );
}

type ShowsPageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: ShowsPageProps): Promise<Metadata> {
  const { labels, locale } = getTranslations((await params).locale);
  return publicPageMetadata(locale, "/shows", {
    title: labels.shows.title,
    description: labels.shows.introPrefix + labels.shows.introSuffix,
  });
}

// Upcoming and past are worked out at render time; the layout's 15-minute revalidation keeps
// the split current. A storage error throws, so a failed regeneration keeps the last page.
export default async function ShowsPage({ params }: ShowsPageProps) {
  const { labels, locale } = getTranslations((await params).locale);
  const shows = await getShows();
  const { upcoming, past } = splitShowsByStatus(shows);
  const hasSplitPricing = shows.some(
    (show) => Boolean(show.priceOnline) || Boolean(show.priceDoor),
  );

  const baseUrl = getSiteBaseUrl();

  return (
    <PageSection>
      {upcoming.length > 0 ? (
        <JsonLd
          data={upcoming.map((show) =>
            buildMusicEventJsonLd(baseUrl, show, {
              shows: localePath(locale, "/shows"),
              home: localePath(locale, "/"),
            }),
          )}
        />
      ) : null}
      <PageIntro
        title={labels.shows.title}
        description={labels.shows.introPrefix + labels.shows.introSuffix}
        photo="/photos/02-guitarist-wide.webp"
      />
      {hasSplitPricing ? (
        <div className="mt-10 grid gap-3 border-2 border-dashed border-text p-5 text-base text-text-muted sm:max-w-2xl">
          <p className="kicker">{labels.shows.ticketPriceGuideTitle}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-2">
              <span className="text-text" aria-hidden="true">
                <OnlinePriceIcon />
              </span>
              <span>{labels.shows.ticketPriceGuideOnline}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="text-text" aria-hidden="true">
                <DoorPriceIcon />
              </span>
              <span>{labels.shows.ticketPriceGuideDoor}</span>
            </span>
          </div>
          <p className="text-sm text-text-dim">{labels.shows.ticketPriceGuideFallbackNote}</p>
        </div>
      ) : null}

      {upcoming.length === 0 && past.length === 0 ? (
        <EmptyNotice message={labels.shows.empty} photo="/photos/03-drummer-wide.webp" />
      ) : (
        <div className="mt-14 grid gap-16">
          {/* Past dates only: say so first, so the list doesn't read as upcoming. */}
          <ShowListSection
            heading={labels.shows.upcomingTitle}
            headingId="upcoming-shows-heading"
            shows={upcoming}
            locale={locale}
            labels={labels.shows}
            highlightFirst
            newTabLabel={labels.common.opensInNewTab}
            emptyMessage={labels.shows.noUpcoming}
          />
          {past.length > 0 ? (
            <ShowListSection
              heading={labels.shows.pastTitle}
              headingId="past-shows-heading"
              shows={past}
              locale={locale}
              labels={labels.shows}
              isPast
              collapseAfter={3}
              newTabLabel={labels.common.opensInNewTab}
            />
          ) : null}
        </div>
      )}
    </PageSection>
  );
}
