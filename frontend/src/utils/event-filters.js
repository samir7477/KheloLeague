function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function hasActiveFilters({ query = "", location = "" } = {}) {
  return Boolean(normalize(query) || normalize(location));
}

/**
 * Filters published API events by search query and location text.
 */
export function filterEvents(events = [], { query = "", location = "" } = {}) {
  const normalizedQuery = normalize(query);
  const normalizedLocation = normalize(location);

  if (!normalizedQuery && !normalizedLocation) {
    return events;
  }

  return events.filter((event) => {
    const searchableText = normalize(
      [
        event.title,
        event.description,
        event.venueName,
        event.villageTownCity,
        event.district,
        event.state,
        event.organiserName,
      ].join(" "),
    );

    const searchableLocation = normalize(
      [
        event.venueName,
        event.villageTownCity,
        event.district,
        event.state,
      ].join(" "),
    );

    const matchesQuery =
      !normalizedQuery || searchableText.includes(normalizedQuery);
    const matchesLocation =
      !normalizedLocation || searchableLocation.includes(normalizedLocation);

    return matchesQuery && matchesLocation;
  });
}
