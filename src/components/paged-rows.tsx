import { createContext, useContext, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Label, styles } from "./ui";

// These endpoints do not document server-side pagination. Keep the existing
// screen scroll container and bound the number of row views mounted in it.
const limit = 20;
const numbers = new Intl.NumberFormat("fa-IR");
export const ScrollToTop = createContext<() => void>(() => {});
export function PagedRows<T>({
  rows,
  children,
}: {
  rows: T[];
  children: (items: T[]) => ReactNode;
}) {
  const top = useContext(ScrollToTop);
  const [requested, setPage] = useState(0);
  if (rows.length <= limit) return children(rows);
  const last = Math.ceil(rows.length / limit) - 1;
  const current = Math.min(requested, last);
  function move(next: number) {
    setPage(next);
    top();
  }
  return (
    <>
      {children(rows.slice(current * limit, (current + 1) * limit))}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 44,
        }}
      >
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          disabled={!current}
          onPress={() => move(current - 1)}
          style={!current && { opacity: 0.36 }}
        >
          <Label style={styles.link}>قبلی</Label>
        </Pressable>
        <Label style={styles.subtitle}>
          {"صفحه " +
            numbers.format(current + 1) +
            " از " +
            numbers.format(last + 1)}
        </Label>
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          disabled={current === last}
          onPress={() => move(current + 1)}
          style={current === last && { opacity: 0.36 }}
        >
          <Label style={styles.link}>بعدی</Label>
        </Pressable>
      </View>
    </>
  );
}
