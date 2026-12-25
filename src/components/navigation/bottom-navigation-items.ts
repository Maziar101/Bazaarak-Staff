import type { Role } from "@/auth/auth-api";
import type { Message } from "@/i18n/messages";
import type { IconName } from "../icon";

const home = { key: "home", icon: "House", label: "home" } as const;
const orders = { key: "orders", icon: "Package", label: "orders" } as const;
const account = {
  key: "account",
  icon: "UserRound",
  label: "account",
} as const;

export const destinations = {
  courier: [
    home,
    { key: "offers", icon: "Radar", label: "offers" },
    orders,
    { key: "income", icon: "Wallet", label: "earnings" },
    account,
  ],
  support: [
    home,
    orders,
    { key: "users", icon: "Users", label: "users" },
    { key: "tickets", icon: "MessageCircle", label: "tickets" },
    account,
  ],
} as const satisfies Record<
  Role,
  readonly { key: string; icon: IconName; label: Message }[]
>;

export type BottomNavigationItem = (typeof destinations)[Role][number];
export type BottomNavigationKey = BottomNavigationItem["key"];

export function workspaceSelection(
  role: Role,
  path: string,
  tab?: string,
  view?: string,
) {
  if (path !== "/" + role && path !== "/account") return null;
  if (
    role === "courier" &&
    (view === "inbox" ||
      (path === "/account" && (view === "profile" || view === "vehicle")))
  )
    return null;
  if (path === "/account") return "account";
  if (role === "courier" && tab === "active") return "orders";
  return (
    destinations[role].find(
      (item) => item.key !== "account" && item.key === tab,
    )?.key ?? "home"
  );
}
