// Formatting and parsing helpers (German locale).

const euroFormat = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const numberFormat = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const weekdayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short" });
const MINUTES_PER_HOUR = 60;
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const euro = value => euroFormat.format(value);
export const number = value => numberFormat.format(value);
export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => HTML_ESCAPES[c]);
export const decimalText = value => value != null ? String(value).replace(".", ",") : "";

// Avoids float artefacts like 50.30 * 0.15 = 7.5449999 -> 7.54
export const roundCents = value => Math.round(Number((value * 100).toPrecision(12))) / 100;

export function toNumber(value) {
  if (value == null || value === "") return null;
  const parsed = typeof value === "string" ? parseFloat(value.replace(",", ".")) : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatWhen(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || "");
  if (!match) return "–";
  const [, year, month, day, hour, minute] = match;
  const date = new Date(+year, +month - 1, +day);
  return `${weekdayFormat.format(date)} ${day}.${month}. ${hour}:${minute}`;
}

export function formatDuration(minutes) {
  const total = Math.round(minutes);
  return `${Math.floor(total / MINUTES_PER_HOUR)}:${String(total % MINUTES_PER_HOUR).padStart(2, "0")} h`;
}

export function townOf(address) {
  if (!address) return "?";
  const match = /\b\d{5}\s+([^,]+)/.exec(address);
  return (match ? match[1] : address).split(",")[0].replace(/\s*(Deutschland|Germany)\s*$/i, "").trim();
}
