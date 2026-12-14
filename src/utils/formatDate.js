const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/**
 * Formats ISO-8601 timestamps matching Android's NoteDateFormatter:
 * - EN: "December, 12 2026"
 * - ID: "12 Desember 2026"
 */
export function formatNoteDate(isoString, locale = "en") {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const day = date.getDate();
  const monthIndex = date.getMonth();
  const year = date.getFullYear();

  if (locale === "id" || locale === "in") {
    return `${day} ${MONTHS_ID[monthIndex]} ${year}`;
  }
  return `${MONTHS_EN[monthIndex]}, ${day} ${year}`;
}
