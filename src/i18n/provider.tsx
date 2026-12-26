import { getLocales, useLocales } from "expo-localization";
import { LocaleProvider } from "expo-router";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type PropsWithChildren,
} from "react";
import { Platform } from "react-native";
import {
  createLocale,
  languageFor,
  type Language,
  type Locale,
} from "./locale";

import { readLanguage, saveLanguage } from "./storage";

type LanguageContextValue = Locale & {
  setLanguage: (language: Language) => Promise<void>;
};
const LanguageContext = createContext<LanguageContextValue | null>(null);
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
  // undefined while hydrating, null while following the device.
  const [preference, setPreference] = useState<Language | null>();
  useEffect(() => {
    let mounted = true;
    void readLanguage().then((saved) => {
      if (mounted) setPreference(saved);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const setLanguage = useCallback((language: Language) => {
    setPreference(language);
    return saveLanguage(language);
  }, []);
  // The hook listens for language changes. Also read the current preference
  // on resume for devices that skipped the event while suspended.
  const device = useMemo(() => {
    const first = active && pausedAt > 0 ? getLocales()[0] : locales[0];
    return languageFor(first?.languageCode || first?.languageTag);
  }, [active, pausedAt, locales]);
  const language = preference ?? device;
  const locale = useMemo(
    () => ({ ...createLocale(language), setLanguage }),
    [language, setLanguage],
  );
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.lang = language;
      document.documentElement.dir = locale.direction;
    }
  }, [language, locale.direction]);
  if (preference === undefined) return null;
  return (
    <LanguageContext.Provider value={locale}>
      <LocaleProvider direction={locale.direction}>{children}</LocaleProvider>
    </LanguageContext.Provider>
  );
}
