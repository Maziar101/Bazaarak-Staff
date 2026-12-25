import type { Operation } from "../api/http.ts";
import type { Role } from "./auth-api.ts";

const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const leg = new RegExp("^courier/legs/" + uuid + "$", "i");
const decision = new RegExp(
  "^courier/offers/" + uuid + "/(accept|reject)$",
  "i",
);
const mark = new RegExp("^user/notifications/" + uuid + "/read$", "i");
const remove = new RegExp("^user/notifications/" + uuid + "$", "i");
const reads = new Set([
  "courier/dashboard",
  "courier/profile",
  "courier/my-legs",
  "courier/nearby",
  "courier/orders",
  "courier/income",
  "user/notifications",
]);
const edits = new Set([
  "courier/profile",
  "courier/vehicle",
  "courier/location",
  "courier/presence",
]);

// Only routes implemented by the staff client. A missing method with a body
// becomes a POST in the transport, so never allow bodies on read operations.
export function allowed(role: Role, path: string, options: Operation) {
  const method = options.method ?? "GET";
  const empty = options.body === undefined;
  if (role === "support")
    return (
      method === "GET" &&
      empty &&
      (path === "support/orders" || path === "support/users")
    );
  if (role !== "courier") return false;
  switch (method) {
    case "GET":
      return empty && reads.has(path);
    case "PUT":
      return empty
        ? path === "user/notifications/read-all" || mark.test(path)
        : edits.has(path) || leg.test(path);
    case "POST":
      return empty && decision.test(path);
    case "DELETE":
      return empty && remove.test(path);
    default:
      return false;
  }
}
