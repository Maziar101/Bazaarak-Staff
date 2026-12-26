import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { languages, type Language } from "@/i18n/locale";
import { useLanguage } from "@/i18n/provider";
import { lightColors as colors } from "@/theme/colors";
import { Icon } from "./icon";
import { Label } from "./ui";

export function LanguageSelectionSheet({
  onClose,
  visible,
}: {
  onClose: () => void;
  visible: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isExpanded = width >= 600 && (width >= 1024 || height >= 600);
  const { language, setLanguage, copy, direction } = useLanguage();

  async function handleSelectLanguage(code: Language) {
    // Selecting the current device language explicitly also pins it.
    await setLanguage(code);
    onClose();
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={[styles.root, isExpanded && styles.rootExpanded]}>
        <Pressable
          accessibilityLabel={copy.close}
          accessibilityRole="button"
          onPress={onClose}
          testID="language-backdrop"
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.white, direction },
            isExpanded && styles.sheetExpanded,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: "#b9b9b9" }]} />
          <Pressable
            accessibilityLabel={copy.close}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={styles.closeButton}
          >
            <Icon color={colors.text} name="X" size={19} />
          </Pressable>

          <Label
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {copy.selectLanguage}
          </Label>
          <Label style={[styles.subtitle, { color: colors.muted }]}>
            {copy.languageHint}
          </Label>

          <ScrollView
            style={styles.optionsScroll}
            contentContainerStyle={styles.optionsList}
          >
            {languages.map((option) => {
              const isSelected = option.code === language;
              return (
                <Pressable
                  key={option.code}
                  accessibilityLabel={`${option.label} (${option.englishLabel})`}
                  accessibilityRole="radio"
                  aria-checked={isSelected}
                  accessibilityState={{
                    checked: isSelected,
                    selected: isSelected,
                  }}
                  onPress={() => void handleSelectLanguage(option.code)}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: isSelected ? "#fafafc" : colors.white,
                      borderColor: isSelected ? "#242423" : colors.border,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[styles.flagWrap, { backgroundColor: "#f4f4f7" }]}
                  >
                    <Label style={styles.flagText}>{option.flag}</Label>
                  </View>
                  <View style={styles.optionCopy}>
                    <Label
                      style={[
                        styles.optionLabel,
                        { color: colors.text },
                        isSelected && styles.optionLabelSelected,
                      ]}
                    >
                      {option.label}
                    </Label>
                    <Label
                      style={[
                        styles.optionSublabel,
                        { color: colors.textMuted },
                      ]}
                    >
                      {option.englishLabel}
                    </Label>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      { borderColor: isSelected ? "#242423" : colors.border },
                    ]}
                  >
                    {isSelected ? (
                      <View
                        style={[
                          styles.radioDot,
                          { backgroundColor: "#242423" },
                        ]}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(17,17,20,0.54)",
  },
  rootExpanded: {
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    maxHeight: "90%",
    paddingHorizontal: 19,
    paddingTop: 42,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "white",
  },
  sheetExpanded: {
    maxWidth: 520,
    borderRadius: 28,
    marginBottom: 40,
  },
  handle: {
    position: "absolute",
    top: 11,
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#b9b9b9",
  },
  closeButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
  },
  title: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  subtitle: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  optionsScroll: {
    flexGrow: 0,
    flexShrink: 1,
    marginTop: 18,
  },
  optionsList: {
    gap: 10,
  },
  optionCard: {
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: "white",
    boxShadow:
      Platform.OS === "android"
        ? "0 2px 4px rgba(0, 0, 0, 0.08)"
        : "0 6px 16px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.07)",
  },
  flagWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f4f4f7",
    alignItems: "center",
    justifyContent: "center",
  },
  flagText: {
    fontSize: 20,
  },
  optionCopy: {
    flex: 1,
    minWidth: 0,
  },
  optionLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  optionLabelSelected: {
    fontWeight: "800",
  },
  optionSublabel: {
    marginTop: 1,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#c3c3c9",
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.text,
  },
  pressed: {
    opacity: 0.75,
  },
});
