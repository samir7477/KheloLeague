function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function hasActiveFilters({ query = "", location = "" } = {}) {
  return Boolean(normalize(query) || normalize(location));
}

/**
 * Filters sample/API event objects by event name and location.
 */
export function filterEvents(events, { query = "", location = "" } = {}) {
  const normalizedQuery = normalize(query);
  const normalizedLocation = normalize(location);

  if (!normalizedQuery && !normalizedLocation) {
    return events;
  }

  return events.filter((event) => {
    const matchesName =
      !normalizedQuery || normalize(event.title).includes(normalizedQuery);

    const searchableLocation = normalize(
      [event.location?.venue, event.location?.city, event.location?.state].join(" "),
    );
    const matchesLocation =
      !normalizedLocation || searchableLocation.includes(normalizedLocation);

    return matchesName && matchesLocation;
  });
}
