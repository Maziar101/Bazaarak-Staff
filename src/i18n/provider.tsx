import { getLocales, useLocales } from "expo-localization";
import { LocaleProvider } from "expo-router";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type PropsWithChildren,
} from "react";
import { Platform } from "react-native";
import { createLocale, languageFor, type Locale } from "./locale";

const LanguageContext = createContext<Locale | null>(null);
export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("Missing language provider");
  return value;
}
export function DeviceLanguage({
  active,
  pausedAt,
  children,
}: PropsWithChildren<{ active: boolean; pausedAt: number }>) {
  const locales = useLocales();
  // The hook listens for language changes. Also read the current preference
  // on resume for devices that skipped the event while suspended.
  const language = useMemo(() => {
    const first = active && pausedAt > 0 ? getLocales()[0] : locales[0];
    return languageFor(first?.languageCode || first?.languageTag);
  }, [active, pausedAt, locales]);
  const locale = useMemo(() => createLocale(language), [language]);
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.lang = language;
      document.documentElement.dir = locale.direction;
    }
  }, [language, locale.direction]);
  return (
    <LanguageContext.Provider value={locale}>
      <LocaleProvider direction={locale.direction}>{children}</LocaleProvider>
    </LanguageContext.Provider>
  );
}
