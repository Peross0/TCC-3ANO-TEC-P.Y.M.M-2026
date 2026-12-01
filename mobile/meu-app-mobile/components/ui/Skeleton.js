import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useAppPreferences } from "../../context/PreferencesContext";
import useMotionEnabled from "./useMotionEnabled";

function SkeletonBlock({ width = "100%", height = 14, radius = 8, style }) {
  const { colors } = useAppPreferences();
  const motion = useMotionEnabled();
  const [pulse] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    if (!motion) {
      pulse.setValue(0.7);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [motion, pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.line,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

// Cartao esqueleto usado enquanto listas carregam (evita tela vazia).
export function SkeletonCard() {
  const { colors } = useAppPreferences();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
    >
      <View style={styles.row}>
        <SkeletonBlock width={44} height={44} radius={12} />
        <View style={styles.lines}>
          <SkeletonBlock width="60%" height={14} />
          <SkeletonBlock width="38%" height={11} />
        </View>
      </View>
      <SkeletonBlock height={11} />
      <SkeletonBlock width="80%" height={11} />
    </View>
  );
}

export default function SkeletonList({ count = 4, style }) {
  return (
    <View
      style={[styles.list, style]}
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
    >
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  lines: { flex: 1, gap: 8 },
});
