import { memo, useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  useTapGesture,
} from "react-native-gesture-handler";
import { usePathname, useGlobalSearchParams, useRouter } from "expo-router";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useSystemMotionAllowed } from "./motion-provider";
import { useLanguage } from "@/i18n/provider";
import type { Role } from "@/auth/auth-api";
import { Icon } from "../icon";
import {
  destinations,
  workspaceSelection,
  type BottomNavigationItem,
  type BottomNavigationKey,
} from "./bottom-navigation-items";
import {
  activeGrowth,
  getContentLimit,
  getPillFrame,
  getTabPill,
  iconSize,
  labelGap,
  pillInset,
} from "./bottom-pill-motion";
import { Label } from "../ui";
import { layout, lightColors as colors } from "@/theme/tokens";
import { surfaceShadow } from "@/theme/surface-shadow";
import {
  createBottomBarFeedback,
  type BottomBarSelection,
} from "./bottom-bar-feedback";

// Keep the bar mounted across router.replace("/account") so its shared values
// survive Account transitions as well as changes to the workspace tab param.
export function WorkspaceNavigation({ role }: { role: Role }) {
  const path = usePathname();
  const { tab, view } = useGlobalSearchParams<{
    tab?: string;
    view?: string;
  }>();
  const router = useRouter();
  const activeItem = workspaceSelection(role, path, tab, view);
  if (!activeItem) return null;
  const onSelectTab = ({ key }: BottomNavigationItem) => {
    if (
      key === activeItem &&
      !(role === "courier" && tab === "active" && key === "orders")
    )
      return false;
    if (key === "account") router.replace("/account");
    else if (path !== "/account") router.setParams({ tab: key });
    else {
      const pathname = role === "courier" ? "/courier" : "/support";
      router.replace(
        key === "home" ? pathname : { pathname, params: { tab: key } },
      );
    }
    return true;
  };
  return (
    <MobileBottomNav
      key={role}
      role={role}
      activeItem={activeItem}
      onSelectTab={onSelectTab}
    />
  );
}

type MobileBottomNavProps = {
  onSelectTab: (item: BottomNavigationItem) => boolean;
  role: Role;
  activeItem: BottomNavigationKey;
};

const barPadding = 7;
const barBorderWidth = 1;
const native = Platform.OS !== "web";
const activateAction = [{ name: "activate" }] as const;

type SelectionState = {
  confirmed: BottomNavigationKey | null;
  pending: BottomBarSelection | null;
};

interface MobileBottomNavItemProps {
  readonly active: boolean;
  readonly count: number;
  readonly item: BottomNavigationItem;
  readonly label: string;
  readonly index: number;
  readonly slotWidth: number;
  readonly rtl: boolean;
  readonly weights: SharedValue<number[]>;
  readonly labelWidths: SharedValue<number[]>;
  readonly onPress: (item: BottomNavigationItem) => void;
}

const MobileBottomNavItem = memo(function MobileBottomNavItem({
  active,
  count,
  item,
  label,
  index,
  slotWidth,
  rtl,
  weights,
  labelWidths,
  onPress,
}: MobileBottomNavItemProps) {
  const activeWidth = getContentLimit(index, count, slotWidth);
  const slotStyle = useAnimatedStyle(() => ({
    flexGrow: 1 + activeGrowth * weights.get()[index],
  }));
  // Both icon colors share one moving center as the label opens or closes.
  const selectedStyle = useAnimatedStyle(() => {
    const progress = weights.get()[index];
    const labelWidth = labelWidths.get()[index];
    const shift = (labelWidth + labelGap) / 2;
    const inset = getTabPill(index, count, slotWidth, labelWidth).shift;
    return {
      opacity: progress,
      transform: [
        {
          translateX:
            (rtl ? -1 : 1) * ((1 - progress) * shift + progress * inset),
        },
      ],
    };
  });
  const unselectedStyle = useAnimatedStyle(() => {
    const progress = weights.get()[index];
    const labelWidth = labelWidths.get()[index];
    const shift = (labelWidth + labelGap) / 2;
    const inset = getTabPill(index, count, slotWidth, labelWidth).shift;
    return {
      opacity: 1 - progress,
      transform: [{ translateX: (rtl ? 1 : -1) * progress * (shift - inset) }],
    };
  });
  const pressed = useSharedValue(false);
  const pressStyle = useAnimatedStyle(() => ({
    opacity: pressed.get() ? 0.55 : 1,
  }));
  const tap = useTapGesture({
    enabled: native,
    onBegin: () => {
      "worklet";
      pressed.set(true);
    },
    onActivate: () => {
      "worklet";
      pressed.set(false);
      onPress(item);
    },
    onFinalize: () => {
      "worklet";
      pressed.set(false);
    },
  });
  const activate = () => scheduleOnUI(onPress, item);
  const accessibility = {
    accessibilityLabel: label,
    accessibilityRole: "tab",
    accessibilityState: { selected: active },
  } as const;
  const visual = (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.visual, pressStyle]}
    >
      <Animated.View
        style={[styles.content, { width: activeWidth }, selectedStyle]}
      >
        <Icon name={item.icon} size={iconSize} color={colors.text} />
        <Label
          numberOfLines={1}
          onLayout={({ nativeEvent }) => {
            const width = nativeEvent.layout.width;
            scheduleOnUI(() => {
              "worklet";
              labelWidths.modify((widths) => {
                widths[index] = width;
                return widths;
              });
            });
          }}
          style={styles.activeLabel}
        >
          {label}
        </Label>
      </Animated.View>
      <Animated.View style={[styles.content, unselectedStyle]}>
        <Icon name={item.icon} size={iconSize} color={colors.tabBarInactive} />
      </Animated.View>
    </Animated.View>
  );

  return (
    <Animated.View style={[styles.itemSlot, slotStyle]}>
      {native ? (
        <GestureDetector gesture={tap}>
          <View
            {...accessibility}
            accessible
            focusable
            accessibilityActions={
              Platform.OS === "android" ? activateAction : undefined
            }
            onAccessibilityAction={({ nativeEvent }) => {
              if (nativeEvent.actionName === "activate") activate();
            }}
            onAccessibilityTap={activate}
            onKeyUp={({ nativeEvent }) => {
              if (nativeEvent.key === "Enter" || nativeEvent.key === " ")
                activate();
            }}
            style={styles.item}
          >
            {visual}
          </View>
        </GestureDetector>
      ) : (
        <Pressable
          {...accessibility}
          onPress={activate}
          style={({ pressed }) => [styles.item, pressed && styles.pressedItem]}
        >
          {visual}
        </Pressable>
      )}
    </Animated.View>
  );
});

const MobileBottomNav = memo(function MobileBottomNav({
  onSelectTab,
  role,
  activeItem,
}: MobileBottomNavProps) {
  const items = destinations[role];
  const tabKeys = items.map((item) => item.key);
  const selection = useSharedValue<SelectionState>({
    confirmed: activeItem,
    pending: null,
  });
  const nextRequest = useSharedValue(0);
  const motionAllowed = useSystemMotionAllowed();
  const labelWidths = useSharedValue(() => tabKeys.map(() => 0));
  const weights = useSharedValue<number[]>(() =>
    tabKeys.map((key) => Number(key === activeItem)),
  );
  useAnimatedReaction(
    () => {
      const current = selection.get();
      return current.pending?.item ?? current.confirmed;
    },
    (selected, previous) => {
      // Confirmation of an optimistic selection must not restart its slide.
      if (motionAllowed && selected === previous) return;
      const target = tabKeys.map((key) => Number(key === selected));
      cancelAnimation(weights);
      weights.set(
        motionAllowed && previous && selected
          ? withTiming(target, {
              duration: 200,
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            })
          : target,
      );
    },
  );
  const selectCurrentTab = useRef(onSelectTab);
  const rollback = useCallback(
    (id?: number) => {
      "worklet";
      const current = selection.get();
      if (current.pending && (id === undefined || current.pending.id === id)) {
        selection.set({ confirmed: current.confirmed, pending: null });
      }
    },
    [selection],
  );
  const [feedback] = useState(() =>
    createBottomBarFeedback((id) => scheduleOnUI(rollback, id)),
  );
  useLayoutEffect(
    () => () => {
      feedback.reset();
      scheduleOnUI(rollback);
    },
    [feedback, rollback],
  );
  useLayoutEffect(() => {
    selectCurrentTab.current = onSelectTab;
  }, [onSelectTab]);
  useLayoutEffect(() => {
    const pending = selection.get().pending;
    const clear = feedback.confirm(activeItem, pending);
    scheduleOnUI(
      (confirmed: BottomNavigationKey | null, clearId?: number) => {
        "worklet";
        const current = selection.get();
        selection.set({
          confirmed,
          pending: current.pending?.id === clearId ? null : current.pending,
        });
      },
      activeItem,
      clear ? pending?.id : undefined,
    );
  }, [activeItem, feedback, selection]);

  const { copy, direction } = useLanguage();
  const rtl = direction === "rtl";
  const { width } = useWindowDimensions();
  const { bottom, left, right } = useSafeAreaInsets();
  const bottomInset = Math.max(layout.bottomNavigationInset, bottom + 8);
  const rowWidth = width - left - right - 2 * (5 + barPadding + barBorderWidth);
  const slotWidth = rowWidth / (items.length + activeGrowth);
  const pillStyle = useAnimatedStyle(() => {
    const frame = getPillFrame(
      weights.get(),
      labelWidths.get(),
      slotWidth,
      rtl,
    );
    return {
      opacity: frame.width > 0 ? 1 : 0,
      width: frame.width,
      transform: [{ translateX: frame.translateX }],
    };
  });

  const dispatchSelection = useCallback(
    (request: BottomBarSelection, item: BottomNavigationItem) => {
      if (selection.get().pending?.id !== request.id) return;
      try {
        feedback.dispatch(request, () => selectCurrentTab.current(item));
      } catch {
        // The feedback handler already scheduled a rollback.
      }
    },
    [feedback, selection],
  );

  const presentSelection = useCallback(
    (item: BottomNavigationItem) => {
      "worklet";
      const current = selection.get();
      const id = nextRequest.get() + 1;
      nextRequest.set(id);
      const pending = { id, item: item.key };
      selection.set({ confirmed: current.confirmed, pending });
      // Let the slide begin before the destination starts mounting.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (selection.get().pending?.id === id)
            scheduleOnRN(dispatchSelection, pending, item);
        });
      });
    },
    [dispatchSelection, nextRequest, selection],
  );

  const Row = native ? GestureHandlerRootView : View;

  return (
    <View
      style={[
        styles.bar,
        {
          direction,
          marginLeft: left + 5,
          marginRight: right + 5,
          marginBottom: bottomInset,
        },
      ]}
    >
      <Row style={styles.row}>
        <Animated.View
          testID="bottom-pill"
          pointerEvents="none"
          style={[styles.activeBackground, pillStyle]}
        />
        {items.map((item, index) => (
          <MobileBottomNavItem
            active={item.key === activeItem}
            count={items.length}
            item={item}
            key={item.key}
            label={copy[item.label]}
            index={index}
            slotWidth={slotWidth}
            rtl={rtl}
            weights={weights}
            labelWidths={labelWidths}
            onPress={presentSelection}
          />
        ))}
      </Row>
    </View>
  );
});

const styles = StyleSheet.create({
  bar: {
    marginTop: 10,
    overflow: "hidden",
    backgroundColor: colors.bottomNavBackground,
    borderColor: colors.bottomNavBorder,
    ...surfaceShadow("0 2px 12px rgba(17,24,39,0.16)"),
    height: layout.bottomNavigationHeight,
    paddingHorizontal: barPadding,
    paddingVertical: 5,
    borderRadius: 25,
    borderWidth: barBorderWidth,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  itemSlot: { flexBasis: 0, minWidth: 0, height: "100%" },
  item: {
    flex: 1,
    width: "100%",
    minHeight: layout.minTouchTarget,
    borderRadius: 20,
  },
  visual: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    position: "absolute",
    top: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: labelGap,
    paddingHorizontal: 4,
  },
  activeBackground: {
    position: "absolute",
    top: pillInset,
    bottom: pillInset,
    backgroundColor: "#f3ede6",
    borderColor: "white",
    boxShadow: "0 2px 6px rgba(58,45,34,0.22)",
    borderRadius: 999,
    borderWidth: 1,
  },
  pressedItem: { opacity: 0.55 },

  activeLabel: {
    flexShrink: 1,
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
    includeFontPadding: false,
  },
});
