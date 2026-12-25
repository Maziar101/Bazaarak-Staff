import { accountApi, readProfile } from "./account/contracts.ts";
import { StaffError, type Operation } from "../api/http.ts";
import {
  assignedSchema,
  dashboardSchema,
  nearbySchema,
  historySchema,
  messageSchema,
  parse,
  progressAllowed,
  point,
  type Leg,
  type Stage,
  type Filter,
  type Point,
} from "./model.ts";

export type Send = (path: string, options: Operation) => Promise<unknown>;
export type Action =
  | { kind: "presence"; online: boolean }
  | { kind: "accept" | "reject"; leg: Leg }
  | { kind: "advance"; leg: Leg; next: Stage };

export function command(action: Action): [string, Operation] {
  if (action.kind === "presence")
    return [
      "courier/presence",
      { method: "PUT", body: { online: action.online, onDuty: action.online } },
    ];
  const id = action.leg.id;
  if (action.kind === "advance") {
    progressAllowed(action.leg, action.next);
    return [
      "courier/legs/" + id,
      { method: "PUT", body: { status: action.next } },
    ];
  }
  return ["courier/offers/" + id + "/" + action.kind, { method: "POST" }];
}

export function courierApi(send: Send) {
  const assignment = async (signal: AbortSignal) =>
    parse(assignedSchema, await send("courier/my-legs", { signal })).legs[0] ??
    null;
  return {
    ...accountApi(send),
    assignment,
    profile: async (signal: AbortSignal) =>
      readProfile(await send("courier/profile", { signal })),
    dashboard: async (signal: AbortSignal) => {
      const data = parse(
        dashboardSchema,
        await send("courier/dashboard", { signal }),
      );
      // Missing is ambiguous. Confirm assignment through my-legs before showing offers.
      const currentMission =
        data.currentMission === undefined
          ? await assignment(signal)
          : data.currentMission;
      return { ...data, currentMission };
    },
    nearby: async (signal: AbortSignal) =>
      parse(nearbySchema, await send("courier/nearby", { signal })).offers,
    history: async (filter: Filter, signal: AbortSignal) =>
      parse(
        historySchema,
        await send("courier/orders", { signal, query: { filter } }),
      ),
    async location(coords: Point, signal: AbortSignal) {
      const body = point(coords.latitude, coords.longitude);
      if (!body) throw new StaffError("invalid");
      const result = await send("courier/location", {
        method: "PUT",
        body,
        signal,
      });
      if (parse(messageSchema, result)?.error) throw new StaffError("rejected");
    },
    async perform(action: Action) {
      const result = parse(messageSchema, await send(...command(action)));
      if (result?.error) throw new StaffError("rejected");
    },
  };
}
