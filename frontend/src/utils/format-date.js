const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Event dates are stored as local ISO strings with an offset. Only the
// calendar date is displayed, so parsing the date portion directly keeps
// server and client output identical regardless of timezone.
function parseDateOnly(dateString) {
  const [year, month, day] = dateString.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatEventDate(dateString) {
  const date = parseDateOnly(dateString);
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function getPosterDateParts(dateString) {
  const date = parseDateOnly(dateString);
  return {
    day: String(date.getUTCDate()).padStart(2, "0"),
    monthYear: `${MONTHS[date.getUTCMonth()].toUpperCase()} ${date.getUTCFullYear()}`,
  };
}
