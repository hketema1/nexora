// ============================================================
// NEXORA - input checks. Money is always whole cents (integers),
// never floating-point dollars, so totals never drift.
// ============================================================

const { HttpError } = require("./http");
const { CATEGORIES } = require("./categories");

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_CENTS = 1_000_000_000; // $10,000,000

function month(value, field = "month") {
  if (typeof value !== "string" || !MONTH_RE.test(value)) {
    throw new HttpError(400, field + " must look like 2026-12");
  }
  return value;
}

function date(value, field = "date") {
  if (typeof value !== "string" || !DATE_RE.test(value)) {
    throw new HttpError(400, field + " must look like 2026-12-03");
  }
  return value;
}

function cents(value, field = "amountCents") {
  if (!Number.isInteger(value) || value <= 0 || value > MAX_CENTS) {
    throw new HttpError(400, field + " must be a whole number of cents above 0");
  }
  return value;
}

function category(value) {
  if (!CATEGORIES.includes(value)) {
    throw new HttpError(400, "category must be one of: " + CATEGORIES.join(", "));
  }
  return value;
}

function text(value, field, maxLength = 120) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if (!cleaned) throw new HttpError(400, field + " is required");
  return cleaned.slice(0, maxLength);
}

// "2026-01" -> "2025-12"
function previousMonth(value) {
  const [year, monthNumber] = value.split("-").map(Number);
  const d = new Date(Date.UTC(year, monthNumber - 2, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

function currentMonth(now = new Date()) {
  return now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0");
}

module.exports = { month, date, cents, category, text, previousMonth, currentMonth };
