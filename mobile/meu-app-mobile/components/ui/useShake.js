import { useEffect, useState } from "react";
import { Animated } from "react-native";
import useMotionEnabled from "./useMotionEnabled";

// Sacudida curta para destacar erro de validacao. Use: const { style, shake } = useShake();
export default function useShake() {
  const motion = useMotionEnabled();
  const [offset] = useState(() => new Animated.Value(0));

  const shake = () => {
    if (!motion) return;
    offset.setValue(0);
    Animated.sequence(
      [8, -8, 6, -6, 3, 0].map((toValue) =>
        Animated.timing(offset, { toValue, duration: 55, useNativeDriver: true }),
      ),
    ).start();
  };

  useEffect(() => () => offset.stopAnimation(), [offset]);

  return { style: { transform: [{ translateX: offset }] }, shake };
}
