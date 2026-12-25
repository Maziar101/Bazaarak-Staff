import { useLayoutEffect, type PropsWithChildren } from "react";
import { Platform } from "react-native";
import Animated, {
  Easing,
  makeMutable,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";
import { useSystemMotionAllowed } from "./motion-provider";

function pageFadeIn() {
  "worklet";
  return withTiming(1, {
    duration: 200,
    easing: Easing.bezier(0.35, 0.05, 0.7, 1),
  });
}

// Staff mounts only the selected body. Its key resets opacity on each tab change.
export function WorkspacePage({
  list,
  children,
}: PropsWithChildren<{ list: boolean }>) {
  const motionAllowed = useSystemMotionAllowed();
  const opacity = useSharedValue(motionAllowed ? 0 : 1);
  useLayoutEffect(() => {
    if (!motionAllowed) opacity.set(1);
    else if (Platform.OS === "android" && list) {
      // Allow Android to draw the new list before starting the fade.
      const frame = makeMutable(-1);
      scheduleOnUI(() => {
        "worklet";
        frame.set(
          requestAnimationFrame(() => {
            frame.set(requestAnimationFrame(() => opacity.set(pageFadeIn())));
          }),
        );
      });
      return () =>
        scheduleOnUI(() => {
          "worklet";
          cancelAnimationFrame(frame.get());
        });
    } else opacity.set(pageFadeIn());
  }, [list, motionAllowed, opacity]);
  const bodyStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View testID="workspace-page" style={[{ flex: 1 }, bodyStyle]}>
      {children}
    </Animated.View>
  );
}
