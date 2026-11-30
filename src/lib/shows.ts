import type { Show } from "@/content/schema";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Africa/Johannesburg is UTC+2 all year (no daylight saving). */
const JOHANNESBURG_OFFSET_MS = 2 * HOUR_MS;
/** A show night ends at 04:00 local time on the day after its start date. */
const END_OF_NIGHT_MS = DAY_MS + 4 * HOUR_MS;

export function getShowTimestamp(show: Pick<Show, "date">): number | null {
  const parsed = Date.parse(show.date);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * When a show stops being "upcoming": 04:00 Johannesburg time on the day after the start
 * date, so it stays on the site (tickets, calendar) for the whole night. A show starting
 * between 00:00 and 04:00 keeps going until 04:00 the following day.
 */
export function getShowEndOfNight(show: Pick<Show, "date">): number | null {
  const start = getShowTimestamp(show);
  if (start === null) return null;
  const localStart = start + JOHANNESBURG_OFFSET_MS;
  const localMidnight = localStart - (((localStart % DAY_MS) + DAY_MS) % DAY_MS);
  return localMidnight - JOHANNESBURG_OFFSET_MS + END_OF_NIGHT_MS;
}

/**
 * Past/upcoming status. The stored `hasHappened` is only the admin's manual "happened"
 * tick; everything else is derived from the date here, so always use this instead of
 * reading the stored field.
 */
export function getResolvedHasHappened(show: Pick<Show, "date" | "hasHappened">, now = Date.now()) {
  if (show.hasHappened === true) {
    return true;
  }

  const endOfNight = getShowEndOfNight(show);
  return endOfNight !== null && endOfNight <= now;
}

export function getUpcomingShow(shows: Show[], now = Date.now()) {
  return [...shows]
    .filter((show) => getShowTimestamp(show) !== null && !getResolvedHasHappened(show, now))
    .sort((a, b) => {
      const aTime = getShowTimestamp(a) ?? Number.POSITIVE_INFINITY;
      const bTime = getShowTimestamp(b) ?? Number.POSITIVE_INFINITY;
      return aTime - bTime;
    })[0];
}

export function splitShowsByStatus(shows: Show[], now = Date.now()) {
  const upcoming: Show[] = [];
  const past: Show[] = [];

  for (const show of shows) {
    if (getResolvedHasHappened(show, now)) {
      past.push(show);
    } else {
      upcoming.push(show);
    }
  }

  upcoming.sort((a, b) => {
    const aTime = getShowTimestamp(a) ?? Number.POSITIVE_INFINITY;
    const bTime = getShowTimestamp(b) ?? Number.POSITIVE_INFINITY;
    return aTime - bTime;
  });

  past.sort((a, b) => {
    const aTime = getShowTimestamp(a) ?? Number.NEGATIVE_INFINITY;
    const bTime = getShowTimestamp(b) ?? Number.NEGATIVE_INFINITY;
    return bTime - aTime;
  });

  return { upcoming, past };
}
