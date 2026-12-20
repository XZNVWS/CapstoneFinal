type FormatLocale = "id" | "en";

const INTL_LOCALE: Record<FormatLocale, string> = {
  id: "id-ID",
  en: "en-GB",
};

const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateFormatters: Record<FormatLocale, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat(INTL_LOCALE.id, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
  en: new Intl.DateTimeFormat(INTL_LOCALE.en, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
};

const dateOnlyFormatters: Record<FormatLocale, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat(INTL_LOCALE.id, {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }),
  en: new Intl.DateTimeFormat(INTL_LOCALE.en, {
    dateStyle: "medium",
    timeZone: "Asia/Jakarta",
  }),
};

const timeOnlyFormatters: Record<FormatLocale, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat(INTL_LOCALE.id, {
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
  en: new Intl.DateTimeFormat(INTL_LOCALE.en, {
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }),
};

const shortDateFormatters: Record<FormatLocale, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat(INTL_LOCALE.id, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }),
  en: new Intl.DateTimeFormat(INTL_LOCALE.en, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }),
};

export function formatCurrency(value: number) {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatDateTime(iso: string, locale: FormatLocale = "id") {
  return dateFormatters[locale].format(new Date(iso));
}

export function formatDate(iso: string, locale: FormatLocale = "id") {
  return dateOnlyFormatters[locale].format(new Date(iso));
}

export function formatShortDate(iso: string, locale: FormatLocale = "id") {
  return shortDateFormatters[locale].format(new Date(iso));
}

export function formatTime(iso: string, locale: FormatLocale = "id") {
  return timeOnlyFormatters[locale].format(new Date(iso));
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

/** Format string angka menjadi ribuan bertitik (contoh: "5000000" -> "5.000.000"). */
export function formatGroupedDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return formatNumber(Number(digits));
}

/** Ambil hanya karakter digit dari input terformat. */
export function stripNonDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
