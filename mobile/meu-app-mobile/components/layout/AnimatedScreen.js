import { useEffect, useState } from "react";
import { Animated } from "react-native";
import useMotionEnabled from "../ui/useMotionEnabled";

export default function AnimatedScreen({ children, style }) {
  const motion = useMotionEnabled();
  const [opacity] = useState(() => new Animated.Value(motion ? 0 : 1));
  const [translateY] = useState(() => new Animated.Value(motion ? 12 : 0));

  useEffect(() => {
    if (!motion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return undefined;
    }

    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [motion, opacity, translateY]);

  return (
    <Animated.View
      style={[{ flex: 1, opacity, transform: [{ translateY }] }, style]}
    >
      {children}
    </Animated.View>
  );
}
