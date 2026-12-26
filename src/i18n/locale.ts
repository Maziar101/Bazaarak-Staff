import { en, fa } from "./messages.ts";
import { de } from "./de.ts";
import { tr } from "./tr.ts";
import { ar } from "./ar.ts";

export const languages = [
  { code: "de", label: "Deutsch", englishLabel: "German", flag: "🇩🇪" },
  { code: "en", label: "English", englishLabel: "English", flag: "🇬🇧" },
  { code: "tr", label: "Türkçe", englishLabel: "Turkish", flag: "🇹🇷" },
  { code: "fa", label: "فارسی", englishLabel: "Persian", flag: "🇮🇷" },
  { code: "ar", label: "العربية", englishLabel: "Arabic", flag: "🌐" },
] as const;
export type Language = (typeof languages)[number]["code"];
const catalogs = { en, fa, de, tr, ar };
const dateLocales = {
  de: "de-DE",
  en: "en-US-u-ca-gregory",
  tr: "tr-TR",
  fa: "fa-IR-u-ca-persian",
  ar: "ar-u-ca-gregory-nu-arab",
};

export function isLanguage(value: unknown): value is Language {
  return languages.some(({ code }) => code === value);
}

export function languageFor(tag?: string | null): Language {
  const prefix = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return isLanguage(prefix) ? prefix : "en";
}

export function createLocale(language: Language) {
  const rtl = language === "fa" || language === "ar";
  const direction = rtl ? ("rtl" as const) : ("ltr" as const);
  const align = rtl ? ("right" as const) : ("left" as const);
  const end = rtl ? ("left" as const) : ("right" as const);
  const copy = catalogs[language];
  const numerals = language === "fa" ? "۰۱۲۳۴۵۶۷۸۹" : "٠١٢٣٤٥٦٧٨٩";
  function digits(value: number | string | null | undefined) {
    if (value == null) return "—";
    const raw = String(value)
      .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
      .replace("٫", ".");
    return rtl
      ? raw.replace(/[0-9]/g, (d) => numerals[Number(d)]).replace(".", "٫")
      : language === "de" || language === "tr"
        ? raw.replace(".", ",")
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
      formatter = new Intl.DateTimeFormat(dateLocales[language], {
        year: compact ? undefined : "numeric",
        month: "short",
        day: "numeric",
        ...(dayOnly
          ? { timeZone: "UTC" }
          : { hour: "2-digit", minute: "2-digit" }),
      });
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
