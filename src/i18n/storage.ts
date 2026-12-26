import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { isLanguage, type Language } from "./locale";

const key = "bazaarak.staff.language.v1";
let pending = Promise.resolve();

export async function readLanguage(): Promise<Language | null> {
  try {
    const value =
      Platform.OS === "web"
        ? window.localStorage.getItem(key)
        : await SecureStore.getItemAsync(key);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLanguage(language: Language) {
  // Serialize writes so a slow native write cannot overwrite a later choice.
  pending = pending
    .then(async () => {
      if (Platform.OS === "web") window.localStorage.setItem(key, language);
      else
        await SecureStore.setItemAsync(key, language, {
          keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
    })
    .catch(() => {
      // The in-memory preference still works when storage is unavailable.
    });
  return pending;
}
