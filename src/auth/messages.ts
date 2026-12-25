import type { Message } from "@/i18n/messages";
import { type Failure } from "@/api/http";
export const messages: Record<Failure, Message> = {
  denied: "staffOnly",
  expired: "expired",
  invalid: "invalidAccount",
  storage: "storageError",
  network: "connectionError",
  limited: "tooManyRequests",
  rejected: "wrongCredentials",
};
