import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

// Entrada gradual de elementos; respeita a preferencia do sistema por menos movimento.
export default function FadeIn({ children, index = 0, style, distance = 8 }) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => { if (active) setReduceMotion(Boolean(value)); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return undefined;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay: Math.min(index, 8) * 40,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [index, progress, reduceMotion]);

  return (
    <Animated.View
      style={[
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
