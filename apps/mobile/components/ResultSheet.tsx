import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { Scan } from '../lib/parseScan';

type Props = {
  scan: Scan;
  copied: boolean;
  onOpen: () => void;
  onCopy: () => void;
  onScanAnother: () => void;
};

export function ResultSheet({ scan, copied, onOpen, onCopy, onScanAnother }: Props) {
  const wifi = scan.kind === 'wifi' ? scan.wifi : undefined;
  const isLink = scan.kind === 'url';
  const canCopy = !wifi || Boolean(wifi.password);
  const title = isLink ? scan.host ?? 'Web link' : wifi ? wifi.ssid : 'Text';
  const details = wifi ? wifi.security : scan.raw;

  return (
    <ScrollView style={styles.sheet} contentContainerStyle={styles.content}
      accessibilityLabel={isLink ? 'QR destination' : 'QR result'} keyboardShouldPersistTaps="handled">
      <Text style={styles.title} accessibilityRole="header" selectable>{title}</Text>
      <Text style={styles.detail} selectable>{details}</Text>
      {!!wifi?.password && <View style={styles.password}><Text style={styles.detail}>Password</Text><Text style={styles.passwordValue} selectable>{wifi.password}</Text></View>}

      <View style={styles.actions}>
        {isLink && (
          <Pressable accessibilityRole="button" style={styles.primary} onPress={onOpen}>
            <Text style={styles.buttonText}>Open link</Text>
          </Pressable>
        )}
        {canCopy && (
          <Pressable accessibilityRole="button" style={isLink ? styles.secondary : styles.primary} onPress={onCopy}>
            <Text accessibilityLiveRegion="polite" style={styles.buttonText}>{copied ? 'Copied' : wifi ? 'Copy password' : 'Copy'}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" style={styles.quiet} onPress={onScanAnother}>
          <Text style={styles.quietText}>Scan another</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.phoneBody, borderTopLeftRadius: 20, borderTopRightRadius: 20, flexGrow: 0, maxHeight: '56%', marginTop: -12 },
  content: { paddingHorizontal: 22, paddingTop: 21, paddingBottom: 6 },
  title: { color: colors.ink, fontFamily: 'System', fontSize: 26, fontWeight: '800', letterSpacing: -0.7 },
  detail: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 4 },
  password: { backgroundColor: colors.chip, borderRadius: 10, marginTop: 12, paddingHorizontal: 12, paddingVertical: 8 },
  passwordValue: { color: colors.ink, fontSize: 16, marginTop: 2 },
  actions: { marginTop: 16, gap: 8 },
  primary: { backgroundColor: colors.accent, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: 8 },
  secondary: { borderWidth: 1, borderColor: colors.sheetBorder, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: 8 },
  quiet: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: colors.ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  quietText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
});
