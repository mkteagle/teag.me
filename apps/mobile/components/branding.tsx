import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../lib/theme';

const foldedMark = require('../assets/folded-t.png');

export function Wordmarks({ size = 17, showMark = true }: { size?: number; showMark?: boolean }) {
  return (
    <View style={styles.row}>
      {showMark && <LogoTile size={Math.round(size * 1.26)} />}
      <Text style={[styles.wordmark, { fontSize: size }]} allowFontScaling={false}>teag.me</Text>
    </View>
  );
}

export function LogoTile({ size = 72 }: { size?: number }) {
  return <Image source={foldedMark} style={{ width: size * 0.68, height: size }} resizeMode="contain" accessible={false} />;
}

export function PulsingDot({
  size = 7,
  color = colors.accent,
  style,
}: {
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] });

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity,
          transform: [{ scale }],
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { color: colors.ink, fontWeight: '800', letterSpacing: -0.8 },
});
