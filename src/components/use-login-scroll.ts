import { useCallback, useEffect, useRef, type ComponentRef } from "react";
import {
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type TextInput,
} from "react-native";

export function useLoginScroll() {
  const identifierRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passRef = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const frame = useRef<number | undefined>(undefined);

  // Focus can precede Android's resize. Measure the resulting viewport so the
  // keyboard height isn't subtracted twice when the OS has already resized it.
  const revealFocus = useCallback(() => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const field = identifierRef.current?.isFocused()
        ? identifierRef.current
        : passRef.current;
      if (!field?.isFocused()) return;
      scroll.current
        ?.getNativeScrollRef()
        ?.measureInWindow((_, top, __, height) => {
          if (!height) return;
          field.measureInWindow((_x, y, _w, h) => {
            if (!h || !field.isFocused()) return;
            const margin = 16;
            const below = y + h + margin - (top + height);
            const above = y - margin - top;
            const delta = below > 0 ? below : Math.min(above, 0);
            if (Math.abs(delta) >= 1)
              scroll.current?.scrollTo({
                y: Math.max(0, offset.current + delta),
                animated: true,
              });
          });
        });
    });
  }, []);

  useEffect(() => {
    const listener = Keyboard.addListener("keyboardDidShow", revealFocus);
    return () => {
      listener.remove();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [revealFocus]);

  return {
    identifierRef,
    passRef,
    revealFocus,
    scrollProps: {
      ref: scroll,
      onLayout: revealFocus,
      onContentSizeChange: revealFocus,
      scrollEventThrottle: 16,
      onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
        offset.current = event.nativeEvent.contentOffset.y;
      },
    },
  };
}
