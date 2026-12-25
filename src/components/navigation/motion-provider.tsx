import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { AccessibilityInfo } from "react-native";

const MotionContext = createContext(false);

export function MotionProvider({ children }: PropsWithChildren) {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduceMotion) => {
        receivedChange = true;
        if (active) setAllowed(!reduceMotion);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (reduceMotion) => {
        if (active && !receivedChange) setAllowed(!reduceMotion);
      },
      () => {},
    );

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return (
    <MotionContext.Provider value={allowed}>{children}</MotionContext.Provider>
  );
}

export function useSystemMotionAllowed() {
  return useContext(MotionContext);
}
