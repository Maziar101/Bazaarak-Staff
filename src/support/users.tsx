import { useState } from "react";
import { View } from "react-native";
import { Label, styles } from "@/components/ui";
import { s } from "@/courier/shared";
import { Avatar, Badge, Choices, Pager, Records, u } from "./common";
import { roles, type RoleFilter } from "./model";
import { useUsers } from "./runtime";

const names = {
  all: "همه",
  customer: "مشتری",
  courier: "پیک",
  vendor: "فروشنده",
};
function roleName(value: string) {
  const key = roles.find((role) => role !== "all" && role === value);
  return key ? names[key] : value || "نامشخص";
}
export function Users({ userId, top }: { userId: string; top: () => void }) {
  const [role, setRole] = useState<RoleFilter>("all");
  const [page, setPage] = useState(1);
  const { query, offline } = useUsers(userId, page, role);
  return (
    <>
      <View>
        <Label style={s.title}>کاربران</Label>
        <Label style={s.small}>فهرست کاربران بازارک</Label>
      </View>
      <Choices
        options={roles}
        selected={role}
        label={(r) => names[r]}
        change={(r) => {
          setRole(r);
          setPage(1);
        }}
      />
      <Records offline={offline} query={query} empty="کاربری در این صفحه نیست">
        {(rows) => (
          <View style={[styles.card, u.list]}>
            {rows.map((row, i) => (
              <View key={row.id} style={[s.row, u.line, i > 0 && u.rule]}>
                <Avatar index={i + 1} name={row.name} />
                <View style={s.flex}>
                  <Label style={s.strong} numberOfLines={1}>
                    {row.name || "—"}
                  </Label>
                  {!!row.email && (
                    <Label
                      style={[s.small, { writingDirection: "ltr" }]}
                      numberOfLines={1}
                    >
                      {row.email}
                    </Label>
                  )}
                </View>
                <Badge
                  text={roleName(row.role)}
                  tone={
                    row.role === "vendor"
                      ? "amber"
                      : row.role === "courier"
                        ? "blue"
                        : "gray"
                  }
                />
              </View>
            ))}
          </View>
        )}
      </Records>
      {(page > 1 || query.isSuccess) && (
        <Pager
          page={page}
          more={!offline && query.isSuccess && query.data.more}
          move={(n) => {
            setPage(n);
            top();
          }}
        />
      )}
    </>
  );
}
