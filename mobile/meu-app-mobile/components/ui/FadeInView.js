import { useEffect, useState } from "react";
import { Animated } from "react-native";
import useMotionEnabled from "./useMotionEnabled";

// Entrada gradual de cartoes/itens; `index` escalona itens de uma lista (limitado para nao atrasar listas longas).
export default function FadeInView({ children, index = 0, style, distance = 10 }) {
  const motion = useMotionEnabled();
  const [progress] = useState(() => new Animated.Value(motion ? 0 : 1));

  useEffect(() => {
    if (!motion) {
      progress.setValue(1);
      return undefined;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay: Math.min(index, 8) * 45,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [index, motion, progress]);

  return (
    <Animated.View
      style={[
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [distance, 0],
              }),
            },
          ],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
