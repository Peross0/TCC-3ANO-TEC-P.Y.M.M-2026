import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useAppPreferences } from "../../context/PreferencesContext";

// Animacoes so rodam quando nem o app (Configuracoes) nem o sistema pedem menos movimento.
export default function useMotionEnabled() {
  const { preferences } = useAppPreferences();
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => {
        if (active) setSystemReduceMotion(Boolean(value));
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      (value) => setSystemReduceMotion(Boolean(value)),
    );
    return () => {
      active = false;
      subscription?.remove?.();
    };
  }, []);

  return !preferences?.reduce_motion && !systemReduceMotion;
}
