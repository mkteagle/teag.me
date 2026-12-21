import { Pressable, Text, View } from 'react-native';
import { colors } from '../lib/theme';

export type AdProps = { onUpgrade: () => void };

export function HouseAd({ onUpgrade }: AdProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onUpgrade}
      style={{ backgroundColor: colors.sheet, borderTopWidth: 1, borderColor: colors.sheetBorder,
        paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>Ad · teag.me Pro</Text>
        <Text style={{ color: colors.ink, fontWeight: '600', marginTop: 3 }}>Sync unlimited links and remove ads.</Text>
      </View>
      <Text style={{ backgroundColor: colors.accentSoft, color: colors.ink, padding: 10, borderRadius: 12, fontWeight: '700' }}>View Pro</Text>
    </Pressable>
  );
}
