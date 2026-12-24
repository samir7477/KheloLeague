export const EVENT_LIFECYCLE_STATUSES = Object.freeze({
  UPCOMING: "upcoming",
  EVENT_DAY: "event_day",
  ENDED: "ended",
});

function calendarDayUtc(year, monthIndex, day) {
  return Date.UTC(year, monthIndex, day);
}

/**
 * Derives an event's time-based lifecycle status from its calendar date.
 * Dates on or before/after today (UTC calendar day) map to ended/event_day/upcoming.
 */
export function getEventLifecycleStatus(eventDate, now = new Date()) {
  if (!(eventDate instanceof Date) && typeof eventDate !== "string") {
    return EVENT_LIFECYCLE_STATUSES.UPCOMING;
  }

  const raw =
    eventDate instanceof Date
      ? eventDate
      : new Date(
          /^\d{4}-\d{2}-\d{2}$/.test(eventDate.trim())
            ? `${eventDate.trim()}T00:00:00.000Z`
            : eventDate,
        );

  if (!raw || Number.isNaN(raw.getTime())) {
    return EVENT_LIFECYCLE_STATUSES.UPCOMING;
  }

  const reference = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const eventDay = calendarDayUtc(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate());
  const today = calendarDayUtc(
    reference.getUTCFullYear(),
    reference.getUTCMonth(),
    reference.getUTCDate(),
  );

  if (eventDay > today) return EVENT_LIFECYCLE_STATUSES.UPCOMING;
  if (eventDay === today) return EVENT_LIFECYCLE_STATUSES.EVENT_DAY;
  return EVENT_LIFECYCLE_STATUSES.ENDED;
}
