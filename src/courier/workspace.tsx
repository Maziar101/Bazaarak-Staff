import { PagedRows } from "@/components/paged-rows";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Artwork, Hero, Label, styles } from "@/components/ui";
import { Icon } from "@/components/icon";
import { lightColors as colors } from "@/theme/colors";
import { type Leg } from "./model";
import { useCourier, failure } from "./runtime";
import { ActionButton, digits, Notice, s, Summary } from "./shared";
import { Delivery, History, Steps } from "./delivery";
import { DeliveryMap } from "./map";

import { Earnings } from "./account/earnings";

export type Tab = "income" | "home" | "offers" | "orders" | "active";

function Dashboard({ name }: { name: string }) {
  const { online, profile, data, confirmed, canAct, busy, offers, act } =
    useCourier();
  const store = profile?.kind === "store";
  const metrics = [
    ["تحویل امروز", data?.today?.success],
    ["در حال ارسال", data?.today?.inProgress],
    [store ? "پیشنهاد فروشگاه" : "پیشنهاد نزدیک", offers?.length],
  ] as const;
  return (
    <>
      <Hero>
        <View style={[s.flex, local.greeting]}>
          <Label style={s.small} numberOfLines={1}>
            {store ? "پیک " + (profile.storeName || "فروشگاه") : "پیک بازارک"}
          </Label>
          <Label style={s.title} numberOfLines={2}>
            {name ? "سلام، " + name.split(/\s+/)[0] : "خوش آمدید"}
          </Label>
          <View style={s.row}>
            {confirmed ? (
              <Switch
                accessibilityLabel="وضعیت فعالیت"
                value={online}
                disabled={busy || (!online && !canAct)}
                trackColor={{ true: colors.success, false: colors.divider }}
                thumbColor="white"
                onValueChange={(online) =>
                  void act({ kind: "presence", online })
                }
              />
            ) : null}
            <Label style={s.strong}>
              {!confirmed ? "وضعیت نامشخص" : online ? "آنلاین" : "آفلاین"}
            </Label>
          </View>
          <Label style={s.small}>
            {!confirmed
              ? "در انتظار اتصال"
              : !online
                ? "دریافت سفارش متوقف است"
                : data?.currentMission
                  ? "ارسال فعال"
                  : data?.presence.onDuty === false
                    ? "خارج از شیفت"
                    : "آماده دریافت سفارش"}
          </Label>
        </View>
        <Artwork type="courier" />
      </Hero>
      <View style={[styles.card, local.metrics]}>
        {metrics.map(([label, value], index) => (
          <View
            key={label}
            style={[s.flex, local.metric, index > 0 && local.divider]}
          >
            <Label style={s.section}>{digits(value)}</Label>
            <Label style={[s.small, { textAlign: "center" }]}>{label}</Label>
          </View>
        ))}
      </View>
    </>
  );
}

function Offer({ leg }: { leg: Leg }) {
  const { act, canOffer, tracking } = useCourier();
  return (
    <View style={styles.card}>
      <Summary leg={leg} />
      <View style={s.row}>
        <ActionButton
          label="پذیرش سفارش"
          primary
          disabled={!canOffer || !tracking.fix}
          onPress={() => void act({ kind: "accept", leg })}
        />
        <ActionButton
          label="رد پیشنهاد"
          disabled={!canOffer}
          onPress={() => void act({ kind: "reject", leg })}
        />
      </View>
    </View>
  );
}

function Offers({
  preview,
  open,
}: {
  preview: boolean;
  open: (tab: Tab) => void;
}) {
  const {
    offers,
    profile,
    data,
    online,
    confirmed,
    mission,
    nearbyError,
    refresh,
  } = useCourier();
  const store = profile?.kind === "store";
  const heading = store ? "پیشنهادهای فروشگاه" : "پیشنهادهای نزدیک";
  if (mission)
    return (
      <>
        <Label style={s.section}>ارسال فعال</Label>
        <Pressable
          style={styles.card}
          accessibilityRole="button"
          onPress={() => open("active")}
        >
          <Summary leg={mission} history />
          <View style={s.row}>
            <Label style={[styles.link, s.flex]}>مشاهده مراحل ارسال</Label>
            <Icon name="ArrowLeft" />
          </View>
        </Pressable>
      </>
    );
  return (
    <>
      <View style={s.row}>
        <View style={s.flex}>
          <Label style={preview ? s.section : s.title}>{heading}</Label>
          {!preview && (
            <Label style={s.small}>
              {store
                ? profile.storeName || "فقط فروشگاه شما"
                : offers
                  ? digits(offers.length) + " پیشنهاد در دسترس"
                  : "پیشنهادهای قابل دریافت شما"}
            </Label>
          )}
        </View>
        {preview ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            style={s.row}
            onPress={() => open("offers")}
          >
            <Label style={styles.link}>مشاهده همه</Label>
            <Icon name="ArrowLeft" size={14} />
          </Pressable>
        ) : (
          confirmed && (
            <Label style={[s.badge, online ? local.online : local.offline]}>
              {online ? "آنلاین" : "آفلاین"}
            </Label>
          )
        )}
      </View>
      <Gate>
        {!online || data?.presence.onDuty === false ? (
          <Notice
            icon="Radar"
            title={
              !online
                ? "برای دریافت پیشنهاد آنلاین شوید"
                : "در حال حاضر خارج از شیفت هستید"
            }
            hint="وضعیت فعالیت را از صفحه خانه تغییر دهید."
          />
        ) : nearbyError ? (
          <Notice
            icon="Radar"
            title="پیشنهادها دریافت نشد"
            hint={failure(nearbyError)}
            retry={refresh}
          />
        ) : !offers ? (
          <Notice loading title="در حال بررسی پیشنهادها…" />
        ) : (
          <>
            {preview && <DeliveryMap legs={offers} />}
            {offers.length === 0 ? (
              <Notice
                icon="Radar"
                title="فعلاً پیشنهادی نیست"
                hint="این بخش به‌صورت خودکار به‌روز می‌شود."
              />
            ) : preview ? (
              <Offer leg={offers[0]} />
            ) : (
              <PagedRows rows={offers}>
                {(rows) => rows.map((leg) => <Offer key={leg.id} leg={leg} />)}
              </PagedRows>
            )}
          </>
        )}
      </Gate>
      {!preview && (
        <Label style={[s.small, { textAlign: "center" }]}>
          هر بار می‌توانید یک سفارش فعال داشته باشید.
        </Label>
      )}
    </>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const { offline, error, verified, refresh } = useCourier();
  if (offline)
    return (
      <Notice
        icon="Globe"
        title="اتصال اینترنت قطع است"
        hint="پس از اتصال، وضعیت فعالیت دوباره بررسی می‌شود."
      />
    );
  if (error)
    return (
      <Notice
        icon="Radar"
        title="وضعیت فعالیت دریافت نشد"
        hint={failure(error)}
        retry={refresh}
      />
    );
  if (!verified) return <Notice loading title="در حال بررسی وضعیت پیک…" />;
  return children;
}
function Tracking() {
  const { tracking, track } = useCourier();
  if (!track || tracking.fix) return null;
  if (!tracking.issue)
    return <Label style={styles.subtitle}>در حال دریافت موقعیت مکانی…</Label>;
  const label = {
    permission: "دسترسی به موقعیت مکانی را از تنظیمات فعال کنید.",
    position: "موقعیت فعلی دریافت نشد.",
    upload: "ثبت موقعیت در بازارک ممکن نشد.",
  }[tracking.issue];
  return <Notice title={label} retry={tracking.retry} />;
}

type WorkspaceProps = { tab: Tab; name: string };
export function CourierWorkspace(props: WorkspaceProps) {
  return props.tab === "income" ? (
    <Earnings />
  ) : (
    <DeliveryWorkspace {...props} />
  );
}
function DeliveryWorkspace({ tab, name }: WorkspaceProps) {
  const router = useRouter();
  const { mission, busy, warning, verified, details } = useCourier();
  const open = (tab: Tab) => router.setParams({ tab });

  if (tab === "orders") return <History open={() => open("active")} />;
  return (
    <>
      {tab === "home" && <Dashboard name={details?.fullName || name} />}
      {busy && <Label style={styles.subtitle}>در حال بررسی درخواست…</Label>}
      {!!warning && (
        <Label accessibilityRole="alert" style={styles.error}>
          {warning}
        </Label>
      )}
      <Tracking />
      {tab === "active" ? (
        <>
          <Pressable
            style={s.row}
            accessibilityRole="button"
            onPress={() => open("orders")}
          >
            <Icon name="ArrowRight" />
            <Label style={s.title}>ارسال فعال</Label>
          </Pressable>
          <Gate>
            {mission ? (
              <Delivery key={mission.id} leg={mission} />
            ) : (
              <Notice icon="Package" title="ارسال فعالی ندارید" />
            )}
          </Gate>
          {!verified && <Steps />}
        </>
      ) : (
        <Offers preview={tab === "home"} open={open} />
      )}
    </>
  );
}

const local = StyleSheet.create({
  greeting: { paddingHorizontal: 16, paddingVertical: 18, gap: 5 },
  metrics: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
    paddingHorizontal: 4,
    paddingVertical: 14,
  },
  metric: { alignItems: "center", gap: 4 },
  divider: { borderStartWidth: 1, borderStartColor: colors.divider },
  online: { color: colors.success, backgroundColor: colors.successBackground },
  offline: { color: colors.muted, backgroundColor: colors.surfaceSecondary },
});
