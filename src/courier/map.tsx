import { useLanguage } from "@/i18n/provider";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/http";
import { Label, styles } from "@/components/ui";
import { Icon } from "@/components/icon";
import { lightColors as colors } from "@/theme/colors";
import { type Leg } from "./model";
import { useCourier } from "./runtime";
import { configSchema, layoutTiles, type Pin } from "./tiles";

export function DeliveryMap({
  legs,
  active = false,
}: {
  legs: Leg[];
  active?: boolean;
}) {
  const { copy } = useLanguage();
  const { tracking, ready } = useCourier();
  const pins: Pin[] = [];
  for (const leg of legs) {
    const point = leg.pickup ?? (!active ? leg.offerPoint : undefined);
    if (point) pins.push({ ...point, label: leg.storeName || copy.store });
  }
  if (tracking.fix)
    pins.push({ ...tracking.fix, label: copy.myLocation, self: true });
  const [width, measure] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const height = active ? 218 : 158;
  const config = useQuery({
    queryKey: ["map", "config"],
    enabled: ready && pins.length > 0,
    staleTime: 3_600_000,
    gcTime: 3_600_000,
    queryFn: async ({ signal }) =>
      configSchema.parse(await request("map/config", { signal })),
  });
  const template = config.data?.templates[attempt];
  const layout =
    width && config.data && template
      ? layoutTiles(pins, width, height, config.data, template)
      : null;
  if (!ready || !pins.length)
    return active ? (
      <Label style={styles.subtitle}>{copy.noLocation}</Label>
    ) : null;
  const failed = config.isError || (!config.isPending && width > 0 && !layout);
  return (
    <View
      style={[s.map, { height }]}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
    >
      {layout && config.data ? (
        <>
          {layout.tiles.map((t) => (
            <Image
              key={t.key}
              source={{ uri: t.uri }}
              style={[s.tile, { start: t.left, top: t.top }]}
              onError={() => setAttempt((a) => (a === attempt ? a + 1 : a))}
            />
          ))}
          {layout.markers.map(({ pin, left, top }, i) => (
            <View
              key={i}
              accessible
              accessibilityLabel={pin.label}
              style={[
                s.pin,
                { start: left - 15, top: top - 15 },
                pin.self && s.self,
              ]}
            >
              {!pin.self && <Icon name="House" size={15} color="white" />}
            </View>
          ))}
          <Label style={s.credit}>
            {config.data.attribution.replace(/<[^>]*>/g, "")}
          </Label>
        </>
      ) : failed ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAttempt(0);
            void config.refetch();
          }}
        >
          <Label style={styles.link}>{copy.reloadMap}</Label>
        </Pressable>
      ) : (
        <Label style={styles.subtitle}>{copy.loadingMap}</Label>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  map: {
    direction: "ltr",
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: "center",
    alignItems: "center",
  },
  tile: { position: "absolute", width: 256, height: 256 },
  pin: {
    position: "absolute",
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "white",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#29292c",
  },
  self: { width: 18, height: 18, margin: 6, backgroundColor: "#367ce8" },
  credit: {
    position: "absolute",
    left: 8,
    bottom: 5,
    paddingHorizontal: 5,
    fontSize: 10,
    lineHeight: 16,
    backgroundColor: "#ffffffee",
    borderRadius: 5,
    writingDirection: "ltr",
  },
});
