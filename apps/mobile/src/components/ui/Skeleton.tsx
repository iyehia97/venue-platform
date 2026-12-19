import { radii } from '@venue/shared';
import { useEffect, useState } from 'react';
import { Animated, type DimensionValue } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

export function Skeleton({ width = '100%', height = 16, radius = radii.sm }: { width?: DimensionValue; height?: DimensionValue; radius?: number }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View accessibilityElementsHidden style={{ width, height, borderRadius: radius, backgroundColor: colors.skeleton, opacity }} />;
}
