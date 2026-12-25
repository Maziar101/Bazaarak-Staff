import { en, fa } from "./messages.ts";

export function languageFor(tag?: string | null) {
  return tag?.trim().toLowerCase().split(/[-_]/)[0] === "fa" ? "fa" : "en";
}
export type Language = ReturnType<typeof languageFor>;

export function createLocale(language: Language) {
  const rtl = language === "fa";
  const direction = rtl ? ("rtl" as const) : ("ltr" as const);
  const align = rtl ? ("right" as const) : ("left" as const);
  const end = rtl ? ("left" as const) : ("right" as const);
  const copy = rtl ? fa : en;
  function digits(value: number | string | null | undefined) {
    if (value == null) return "—";
    const raw = String(value)
      .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
      .replace("٫", ".");
    return rtl
      ? raw.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]).replace(".", "٫")
      : raw;
  }

  // A date-only API field is a calendar day. Only timestamps represent
  // instants that should move across a timezone boundary.
  const formats = new Map<string, Intl.DateTimeFormat>();
  function date(value?: string | null, compact = false) {
    if (!value) return "—";
    const iso =
      /^(\d{4}-\d{2}-\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(
        value,
      );
    if (!iso) return digits(value);
    const dayOnly = compact || value.length === 10;
    const instant = new Date(dayOnly ? iso[1] : value.replace(" ", "T"));
    if (!Number.isFinite(instant.getTime())) return digits(value);
    const key = compact ? "short" : dayOnly ? "date" : "time";
    let formatter = formats.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(
        rtl ? "fa-IR-u-ca-persian" : "en-US-u-ca-gregory",
        {
          year: compact ? undefined : "numeric",
          month: "short",
          day: "numeric",
          ...(dayOnly
            ? { timeZone: "UTC" }
            : { hour: "2-digit", minute: "2-digit" }),
        },
      );
      formats.set(key, formatter);
    }
    return formatter.format(instant);
  }
  function amount(
    value: number | string | null | undefined,
    currency?: string | null,
  ) {
    return value == null
      ? "—"
      : "\u2066" + digits(value) + "\u2069" + (currency ? " " + currency : "");
  }
  return { language, copy, rtl, direction, align, end, digits, date, amount };
}
export type Locale = ReturnType<typeof createLocale>;
