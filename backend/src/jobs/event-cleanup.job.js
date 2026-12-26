import { env } from "../config/env.js";
import Event from "../models/Event.js";
import { cleanupUnreferencedEventPosterWithResult } from "../services/image-storage.service.js";
import {
  getActiveEventDateCutoff,
  getZonedDateTimeParts,
} from "../utils/event-status.js";

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const cleanupState = {
  running: false,
};

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getZonedDateTimeParts(date, timeZone);
  if (!parts) return 0;

  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const epochSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - epochSeconds;
}

/**
 * Computes the next moment the daily cleanup should run in the configured
 * timezone. Uses two offset passes so the result stays correct across DST
 * changes in timezones that observe them.
 */
export function getNextEventCleanupAt(
  now = new Date(),
  timeZone = env.event.timezone,
  hour = env.event.cleanupHour,
  minute = 0,
) {
  const reference =
    now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const parts = getZonedDateTimeParts(reference, timeZone);
  if (!parts) return new Date(reference.getTime() + MS_PER_DAY);

  const nowLocalAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  let targetLocalAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    hour,
    minute,
    0,
  );

  if (targetLocalAsUtc <= nowLocalAsUtc) {
    targetLocalAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day + 1,
      hour,
      minute,
      0,
    );
  }

  const offsetAtNow = getTimeZoneOffsetMs(reference, timeZone);
  const firstGuess = targetLocalAsUtc - offsetAtNow;
  const offsetAtTarget = getTimeZoneOffsetMs(new Date(firstGuess), timeZone);
  let target = targetLocalAsUtc - offsetAtTarget;

  // Safety guard for unusual timezone transitions.
  while (target <= reference.getTime()) {
    target += MS_PER_DAY;
  }

  return new Date(target);
}

async function executeCleanup({ now, timeZone, batchSize }) {
  const cutoff = getActiveEventDateCutoff(now, timeZone);
  const expiredFilter = { eventDate: { $lt: cutoff } };
  const stats = {
    skipped: false,
    cutoff: cutoff.toISOString(),
    scanned: 0,
    deleted: 0,
    posterCleanupSucceeded: 0,
    failedPosterCleanups: 0,
  };

  while (true) {
    const candidates = await Event.find(expiredFilter)
      .select("_id")
      .limit(batchSize)
      .lean();

    if (!Array.isArray(candidates) || candidates.length === 0) break;

    let deletedInBatch = 0;

    for (const candidate of candidates) {
      const eventId = candidate?._id;
      if (!eventId) continue;
      stats.scanned += 1;

      // Re-check the expiry condition atomically so concurrent cleanup runs or
      // an owner extending the event date cannot cause an unsafe deletion.
      const deleted = await Event.findOneAndDelete({
        _id: eventId,
        eventDate: { $lt: cutoff },
      });

      if (!deleted) continue;

      deletedInBatch += 1;
      stats.deleted += 1;

      if (deleted.posterPublicId || deleted.posterUrl) {
        try {
          const cleanup = await cleanupUnreferencedEventPosterWithResult({
            posterPublicId: deleted.posterPublicId,
            posterUrl: deleted.posterUrl,
          });
          if (cleanup.failed) stats.failedPosterCleanups += 1;
          else if (cleanup.cleaned) stats.posterCleanupSucceeded += 1;
        } catch {
          stats.failedPosterCleanups += 1;
        }
      }
    }

    if (deletedInBatch === 0) break;
    if (candidates.length < batchSize) break;
  }

  return stats;
}

/**
 * Permanently deletes events whose 3-day Ended period has passed (on the 4th
 * calendar day after the event date) and cleans up their unreferenced posters.
 * Only one cleanup run executes at a time.
 */
export async function cleanupExpiredEvents({
  now = new Date(),
  timeZone = env.event.timezone,
  batchSize = 100,
} = {}) {
  if (cleanupState.running) {
    return {
      skipped: true,
      reason: "already_running",
      scanned: 0,
      deleted: 0,
      posterCleanupSucceeded: 0,
      failedPosterCleanups: 0,
    };
  }

  cleanupState.running = true;

  try {
    const safeBatchSize =
      Number.isInteger(batchSize) && batchSize > 0 ? batchSize : 100;
    return await executeCleanup({
      now,
      timeZone,
      batchSize: safeBatchSize,
    });
  } finally {
    cleanupState.running = false;
  }
}

export function isEventCleanupRunning() {
  return cleanupState.running;
}

let activeScheduler = null;

/**
 * Starts the daily cleanup scheduler. Runs a catch-up cleanup immediately so
 * events missed while the server was offline are removed on startup, then
 * runs every day at EVENT_CLEANUP_HOUR in EVENT_TIMEZONE.
 */
export function startEventCleanupScheduler({ logger = console } = {}) {
  if (activeScheduler) return activeScheduler.stop;

  const state = {
    stopped: false,
    timer: null,
    nextRunAt: null,
  };

  const runCleanup = async () => {
    try {
      const stats = await cleanupExpiredEvents();
      if (
        !stats.skipped &&
        (stats.deleted > 0 || stats.failedPosterCleanups > 0) &&
        typeof logger?.log === "function"
      ) {
        const parts = [
          `Automatic event cleanup deleted ${stats.deleted} expired event(s)`,
        ];
        if (stats.posterCleanupSucceeded > 0) {
          parts.push(`cleaned ${stats.posterCleanupSucceeded} poster(s)`);
        }
        if (stats.failedPosterCleanups > 0) {
          parts.push(`${stats.failedPosterCleanups} poster cleanup(s) failed`);
        }
        logger.log(`${parts.join("; ")}.`);
      }
      if (
        !stats.skipped &&
        stats.failedPosterCleanups > 0 &&
        typeof logger?.error === "function"
      ) {
        logger.error(
          `Automatic event cleanup could not remove ${stats.failedPosterCleanups} associated poster(s).`,
        );
      }
      return stats;
    } catch (error) {
      if (typeof logger?.error === "function") {
        logger.error(
          "Automatic event cleanup failed:",
          error?.message ?? error,
        );
      }
      return null;
    }
  };

  const scheduleNext = () => {
    if (state.stopped) return;

    const now = new Date();
    const nextRunAt = getNextEventCleanupAt(now);
    state.nextRunAt = nextRunAt;
    const delay = Math.min(
      Math.max(nextRunAt.getTime() - now.getTime(), 1000),
      MAX_TIMEOUT_MS,
    );

    state.timer = setTimeout(async () => {
      state.timer = null;
      await runCleanup();
      scheduleNext();
    }, delay);

    if (typeof state.timer.unref === "function") state.timer.unref();
  };

  const stop = () => {
    if (state.stopped) return;
    state.stopped = true;
    if (state.timer) clearTimeout(state.timer);
    state.timer = null;
    if (activeScheduler === state) activeScheduler = null;
  };

  state.stop = stop;
  activeScheduler = state;

  // Catch-up run for downtime plus daily execution at the configured hour.
  void runCleanup();
  scheduleNext();

  return stop;
}
