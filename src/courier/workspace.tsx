import { useLanguage } from "@/i18n/provider";
import { PagedRows } from "@/components/paged-rows";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Artwork, Hero, Label, styles } from "@/components/ui";
import { Icon } from "@/components/icon";
import { lightColors as colors } from "@/theme/colors";
import { type Leg } from "./model";
import { useCourier, failure } from "./runtime";
import { ActionButton, Notice, s, Summary } from "./shared";
import { Delivery, History, Steps } from "./delivery";
import { DeliveryMap } from "./map";

import { Earnings } from "./account/earnings";

export type Tab = "income" | "home" | "offers" | "orders" | "active";

function Dashboard({ name }: { name: string }) {
  const { copy, digits } = useLanguage();
  const {
    online,
    profile,
    data,
    confirmed,
    canAct,
    busy,
    offers,
    act,
    readOnly,
  } = useCourier();
  const store = profile?.kind === "store";
  const metrics = [
    [copy.todayDeliveries, data?.today?.success],
    [copy.delivering, data?.today?.inProgress],
    [store ? copy.storeOffer : copy.nearbyOffer, offers?.length],
  ] as const;
  return (
    <>
      <Hero>
        <View style={[s.flex, local.greeting]}>
          <Label style={s.small} numberOfLines={1}>
            {store
              ? copy.storeCourier + (profile.storeName || copy.store)
              : profile?.kind === "platform"
                ? copy.platformCourier
                : copy.courier}
          </Label>
          <Label style={s.title} numberOfLines={2}>
            {name ? copy.hello + name.split(/\s+/)[0] : copy.welcome}
          </Label>
          <View style={s.row}>
            {confirmed ? (
              <Switch
                accessibilityLabel={copy.availability}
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
              {!confirmed
                ? copy.unknownStatus
                : online
                  ? copy.online
                  : copy.offline}
            </Label>
          </View>
          {!(
            readOnly &&
            online &&
            !data?.currentMission &&
            data?.presence.onDuty !== false
          ) && (
            <Label style={s.small}>
              {!confirmed
                ? copy.waiting
                : !online
                  ? copy.paused
                  : data?.currentMission
                    ? copy.activeDelivery
                    : data?.presence.onDuty === false
                      ? copy.offDuty
                      : copy.ready}
            </Label>
          )}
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
  const { copy } = useLanguage();
  const { act, canOffer, tracking } = useCourier();
  return (
    <View style={styles.card}>
      <Summary leg={leg} />
      <View style={s.row}>
        <ActionButton
          label={copy.accept}
          primary
          disabled={!canOffer || !tracking.fix}
          onPress={() => void act({ kind: "accept", leg })}
        />
        <ActionButton
          label={copy.reject}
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
  const { copy, digits } = useLanguage();
  const {
    offers,
    profile,
    data,
    online,
    confirmed,
    mission,
    nearbyError,
    offersBlocked,
    refresh,
  } = useCourier();
  const store = profile?.kind === "store";
  const heading = store ? copy.storeOffers : copy.nearbyOffers;
  if (mission)
    return (
      <>
        <Label style={s.section}>{copy.activeDelivery}</Label>
        <Pressable
          style={styles.card}
          accessibilityRole="button"
          onPress={() => open("active")}
        >
          <Summary leg={mission} history />
          <View style={s.row}>
            <Label style={[styles.link, s.flex]}>{copy.viewSteps}</Label>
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
                ? profile.storeName || copy.storeOnly
                : offers
                  ? digits(offers.length) +
                    (offers.length === 1
                      ? copy.singleOffer
                      : copy.availableOffers)
                  : copy.eligibleOffers}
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
            <Label style={styles.link}>{copy.viewAll}</Label>
            <Icon name="ArrowLeft" size={14} />
          </Pressable>
        ) : (
          confirmed && (
            <Label style={[s.badge, online ? local.online : local.offline]}>
              {online ? copy.online : copy.offline}
            </Label>
          )
        )}
      </View>
      <Gate>
        {!online || data?.presence.onDuty === false ? (
          <Notice
            icon="Radar"
            title={
              !online ? (profile ? copy.goOnline : copy.offline) : copy.offShift
            }
            hint={profile ? copy.changeAvailability : undefined}
          />
        ) : nearbyError ? (
          <Notice
            icon="Radar"
            title={copy.offerError}
            hint={copy[failure(nearbyError)]}
            retry={refresh}
          />
        ) : offersBlocked ? (
          <Notice icon="Radar" title={copy.offersNeedScope} retry={refresh} />
        ) : !offers ? (
          <Notice loading title={copy.loadingOffers} />
        ) : (
          <>
            {preview && <DeliveryMap legs={offers} />}
            {offers.length === 0 ? (
              <Notice
                icon="Radar"
                title={copy.noOffers}
                hint={copy.autoRefresh}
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
          {copy.oneOrder}
        </Label>
      )}
    </>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const { copy } = useLanguage();
  const { offline, error, verified, refresh } = useCourier();
  if (offline)
    return (
      <Notice
        icon="Globe"
        title={copy.disconnected}
        hint={copy.refreshStatus}
      />
    );
  if (error)
    return (
      <Notice
        icon="Radar"
        title={copy.availabilityError}
        hint={copy[failure(error)]}
        retry={refresh}
      />
    );
  if (!verified) return <Notice loading title={copy.checkingCourier} />;
  return children;
}
function Tracking() {
  const { copy } = useLanguage();
  const { tracking, track } = useCourier();
  if (!track || tracking.fix) return null;
  if (!tracking.issue)
    return <Label style={styles.subtitle}>{copy.locating}</Label>;
  const label = {
    permission: copy.locationPermission,
    position: copy.locationError,
    upload: copy.uploadError,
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
  const { copy } = useLanguage();
  const router = useRouter();
  const { mission, busy, warning, verified, details, readOnly } = useCourier();
  const open = (tab: Tab) => router.setParams({ tab });

  if (tab === "orders") return <History open={() => open("active")} />;
  return (
    <>
      {tab === "home" && <Dashboard name={details?.fullName || name} />}
      {readOnly && verified && (
        <Label style={styles.subtitle}>{copy.deliveryReadOnly}</Label>
      )}
      {busy && <Label style={styles.subtitle}>{copy.processingRequest}</Label>}
      {!!warning && (
        <Label accessibilityRole="alert" style={styles.error}>
          {copy[warning]}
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
            <Label style={s.title}>{copy.activeDelivery}</Label>
          </Pressable>
          <Gate>
            {mission ? (
              <Delivery key={mission.id} leg={mission} />
            ) : (
              <Notice icon="Package" title={copy.noDelivery} />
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
