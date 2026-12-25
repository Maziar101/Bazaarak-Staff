import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { Vault } from "./session";

const key = "bazaarak.staff.session.v1";
const options = {
  keychainService: "com.realmaziar.bazaarak.staff.session",
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

// Browser previews never put staff tokens in cookies, localStorage or sessionStorage.
let memory: string | null = null;
export const vault: Vault =
  Platform.OS === "web"
    ? {
        async read() {
          return memory;
        },
        async write(value) {
          memory = value;
        },
        async clear() {
          memory = null;
        },
      }
    : {
        read: () => SecureStore.getItemAsync(key, options),
        write: (value) => SecureStore.setItemAsync(key, value, options),
        clear: () => SecureStore.deleteItemAsync(key, options),
      };
