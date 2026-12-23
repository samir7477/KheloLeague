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
  if (typeof dateString !== "string" || !dateString.trim()) return null;

  const datePart = dateString.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;

  const [year, month, day] = datePart.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function formatEventDate(dateString) {
  const date = parseDateOnly(dateString);
  if (!date) return "Date to be announced";
  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function getPosterDateParts(dateString) {
  const date = parseDateOnly(dateString);
  if (!date) {
    return { day: "--", monthYear: "DATE TBA" };
  }

  return {
    day: String(date.getUTCDate()).padStart(2, "0"),
    monthYear: `${MONTHS[date.getUTCMonth()].toUpperCase()} ${date.getUTCFullYear()}`,
  };
}
