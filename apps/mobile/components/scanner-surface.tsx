import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { Wordmarks } from './branding';
import { Portrait, type Account } from './Portrait';
import { Reticle } from './Reticle';

export function ScannerHeader({ onPhotos }: { onPhotos: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.toolbar}>
        <Wordmarks size={22} />
        <Pressable accessibilityRole="button" accessibilityLabel="Scan from Photos" onPress={onPhotos} style={styles.photos}>
          <Text style={styles.photosText}>Photos</Text>
        </Pressable>
      </View>
      <Text style={styles.scanLabel}>Scan</Text>
    </View>
  );
}

export function ScannerViewfinder({ children }: { children?: ReactNode }) {
  return (
    <View style={styles.camera}>
      {children}
      <View style={styles.reticle} pointerEvents="none"><Reticle /></View>
    </View>
  );
}

export function ScannerActions({ hint, onCreate, onHistory, onAccount, account, children }: {
  hint: string;
  onCreate: () => void;
  onHistory: () => void;
  onAccount: () => void;
  account?: Account;
  children?: ReactNode;
}) {
  return (
    <View style={styles.bottomBar}>
      <Text style={styles.hintText} accessibilityLiveRegion="polite">{hint}</Text>
      <View style={styles.navRow}>
        <Pressable accessibilityRole="button" style={styles.navButton} onPress={onCreate}>
          <Text style={styles.navLabel}>Create</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.navButton} onPress={onHistory}>
          <Text style={styles.navLabel}>History</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={[styles.navButton, { flexDirection: 'row', gap: 5 }]} onPress={onAccount}>
          {account && <Portrait user={account} size={22} />}
          <Text style={styles.navLabel}>Account</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingBottom: 14, alignItems: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  photos: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  photosText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  scanLabel: { backgroundColor: colors.accentSoft, color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 6, paddingHorizontal: 24, paddingVertical: 7, borderRadius: 20, overflow: 'hidden' },
  camera: { flex: 1, minHeight: 148, overflow: 'hidden', borderRadius: 20, backgroundColor: colors.camera },
  reticle: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 8 },
  hintText: { color: colors.muted, fontSize: 14, fontWeight: '500', textAlign: 'center' },
  navRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, alignSelf: 'stretch' },
  navButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.chip },
  navLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' },
});
