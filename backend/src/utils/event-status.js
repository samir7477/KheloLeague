import { env } from "../config/env.js";

export const EVENT_LIFECYCLE_STATUSES = Object.freeze({
  UPCOMING: "upcoming",
  EVENT_DAY: "event_day",
  ENDED: "ended",
});

// An event stays visible as "Ended" for the next 3 complete calendar days after
// its event date and becomes eligible for automatic deletion on day 4.
export const EVENT_ENDED_DAYS = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const dateTimeFormatterCache = new Map();

function getDateTimeFormatter(timeZone) {
  let formatter = dateTimeFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    dateTimeFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function getZonedDateTimeParts(date, timeZone = env.event.timezone) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;

  const parts = {};
  for (const part of getDateTimeFormatter(timeZone).formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }

  if (
    !Number.isFinite(parts.year) ||
    !Number.isFinite(parts.month) ||
    !Number.isFinite(parts.day)
  ) {
    return null;
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: Number.isFinite(parts.hour) ? parts.hour : 0,
    minute: Number.isFinite(parts.minute) ? parts.minute : 0,
    second: Number.isFinite(parts.second) ? parts.second : 0,
  };
}

export function getCalendarDateKey(date, timeZone = env.event.timezone) {
  const parts = getZonedDateTimeParts(date, timeZone);
  if (!parts) return null;

  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function dateKeyToDayNumber(dateKey) {
  const match = DATE_ONLY_PATTERN.exec(String(dateKey ?? ""));
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const check = new Date(timestamp);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(timestamp / MS_PER_DAY);
}

/**
 * Event dates are stored as calendar dates at UTC midnight (YYYY-MM-DD), so
 * their UTC calendar components identify the event day. "Today" is evaluated
 * in the single configured EVENT_TIMEZONE for every comparison.
 */
function eventDateToDayNumber(eventDate) {
  if (typeof eventDate === "string") {
    const trimmed = eventDate.trim();
    if (!trimmed) return null;

    const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
    if (dateOnlyMatch) return dateKeyToDayNumber(trimmed);

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return Math.floor(
      Date.UTC(
        parsed.getUTCFullYear(),
        parsed.getUTCMonth(),
        parsed.getUTCDate(),
      ) / MS_PER_DAY,
    );
  }

  if (eventDate instanceof Date && !Number.isNaN(eventDate.getTime())) {
    return Math.floor(
      Date.UTC(
        eventDate.getUTCFullYear(),
        eventDate.getUTCMonth(),
        eventDate.getUTCDate(),
      ) / MS_PER_DAY,
    );
  }

  return null;
}

export function getEventLifecycleInfo(
  eventDate,
  now = new Date(),
  timeZone = env.event.timezone,
) {
  const eventDayNumber = eventDateToDayNumber(eventDate);

  if (eventDayNumber === null) {
    return {
      status: EVENT_LIFECYCLE_STATUSES.UPCOMING,
      daysAfterEvent: null,
      expired: false,
    };
  }

  const reference =
    now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const todayDayNumber = dateKeyToDayNumber(
    getCalendarDateKey(reference, timeZone),
  );

  if (todayDayNumber === null) {
    return {
      status: EVENT_LIFECYCLE_STATUSES.UPCOMING,
      daysAfterEvent: null,
      expired: false,
    };
  }

  const daysAfterEvent = todayDayNumber - eventDayNumber;

  if (daysAfterEvent < 0) {
    return {
      status: EVENT_LIFECYCLE_STATUSES.UPCOMING,
      daysAfterEvent,
      expired: false,
    };
  }

  if (daysAfterEvent === 0) {
    return {
      status: EVENT_LIFECYCLE_STATUSES.EVENT_DAY,
      daysAfterEvent,
      expired: false,
    };
  }

  if (daysAfterEvent <= EVENT_ENDED_DAYS) {
    return {
      status: EVENT_LIFECYCLE_STATUSES.ENDED,
      daysAfterEvent,
      expired: false,
    };
  }

  return {
    status: null,
    daysAfterEvent,
    expired: true,
  };
}

/**
 * Derives an event's time-based lifecycle status from its event date and the
 * configured timezone. Returns null once the 3-day Ended period has passed
 * and the event is due for automatic deletion.
 */
export function getEventLifecycleStatus(
  eventDate,
  now = new Date(),
  timeZone = env.event.timezone,
) {
  return getEventLifecycleInfo(eventDate, now, timeZone).status;
}

export function isEventExpired(
  eventDate,
  now = new Date(),
  timeZone = env.event.timezone,
) {
  return getEventLifecycleInfo(eventDate, now, timeZone).expired;
}

/**
 * Returns the first event-date instant that is still active (not expired).
 * Events with eventDate before this cutoff are past their 3-day Ended period.
 * Example: on 19 January 2027 the cutoff is 16 January 2027, so an event on
 * 15 January 2027 is expired while a 16 January 2027 event is still Ended.
 */
export function getActiveEventDateCutoff(
  now = new Date(),
  timeZone = env.event.timezone,
) {
  const reference =
    now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const todayDayNumber = dateKeyToDayNumber(
    getCalendarDateKey(reference, timeZone),
  );

  if (todayDayNumber === null) {
    return new Date(0);
  }

  return new Date((todayDayNumber - EVENT_ENDED_DAYS) * MS_PER_DAY);
}
