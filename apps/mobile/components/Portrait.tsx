import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { defaultPortrait, portraits } from '../../web/lib/avatars';
import { API_BASE_URL, authClient, type Preference } from '../lib/auth-client';
import { colors } from '../lib/theme';

export type Account = { id: string; image?: string | null };
// Metro needs literal asset paths so the current portraits work offline.
const bundled: Record<string, number> = {
  '/avatars/portrait-01.webp': require('../../web/public/avatars/portrait-01.webp'),
  '/avatars/portrait-02.webp': require('../../web/public/avatars/portrait-02.webp'),
  '/avatars/portrait-03.webp': require('../../web/public/avatars/portrait-03.webp'),
  '/avatars/portrait-04.webp': require('../../web/public/avatars/portrait-04.webp'),
  '/avatars/portrait-05.webp': require('../../web/public/avatars/portrait-05.webp'),
  '/avatars/portrait-06.webp': require('../../web/public/avatars/portrait-06.webp'),
  '/avatars/portrait-07.webp': require('../../web/public/avatars/portrait-07.webp'),
  '/avatars/portrait-08.webp': require('../../web/public/avatars/portrait-08.webp'),
  '/avatars/portrait-09.webp': require('../../web/public/avatars/portrait-09.webp'),
  '/avatars/portrait-10.webp': require('../../web/public/avatars/portrait-10.webp'),
  '/avatars/portrait-11.webp': require('../../web/public/avatars/portrait-11.webp'),
  '/avatars/portrait-12.webp': require('../../web/public/avatars/portrait-12.webp'),
};
const local = /^\/avatars\/[a-z0-9-]+\.webp$/;

export function Portrait({ user, size }: { user: Account; size: number }) {
  const [failed, setFailed] = useState<string>();
  const photo = user.image;
  const path = photo && photo !== failed && (local.test(photo) || /^(https:\/\/|data:image\/(jpeg|webp|png);base64,)/i.test(photo))
    ? photo : defaultPortrait(user.id);
  return <Image source={bundled[path] ?? { uri: local.test(path) ? API_BASE_URL + path : path }}
    onError={() => setFailed(path)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.chip }} />;
}

export function PreferencePicker({ value, change }: { value: Preference; change: (v: Preference) => void }) {
  return <View style={styles.section}>
    <Text style={styles.label}>Avatar for new accounts</Text>
    <View style={styles.row}>
      {(['', 'woman', 'man'] as const).map((choice, i) =>
        <Pressable key={choice} accessibilityRole="radio" accessibilityState={{ checked: value === choice }}
          onPress={() => change(choice)} style={[styles.button, value === choice && styles.active]}>
          <Text style={styles.label}>{['Default', 'Woman', 'Man'][i]}</Text>
        </Pressable>)}
    </View>
    {!value && <Text style={{ color: colors.muted }}>Use your profile photo or a random portrait.</Text>}
  </View>;
}

export function AvatarEditor({ user }: { user: Account }) {
  const [editing, edit] = useState(false);
  const [photo, select] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function pick() {
    setBusy(true);
    try {
      const result = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.fileSize ?? 0) > 15_000_000) throw new Error();
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 192) {
        context.resize(asset.width > asset.height ? { width: 192 } : { height: 192 });
      }
      const bitmap = await context.renderAsync();
      const image = await bitmap.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true });
      if (!image.base64 || image.base64.length + 23 > 210000) throw new Error();
      select('data:image/jpeg;base64,' + image.base64);
    } catch {
      Alert.alert('Could not read photo', 'Choose a smaller photo under 15 MB.');
    } finally { setBusy(false); }
  }
  async function save() {
    setBusy(true);
    try {
      const result = await authClient.updateUser({ image: photo });
      if (result.error) throw new Error();
      edit(false);
    } catch { Alert.alert('Could not save avatar', 'Please try again.'); }
    finally { setBusy(false); }
  }
  const selected = photo ?? defaultPortrait(user.id);
  return <View style={styles.section}>
    <View style={styles.row}>
      <Portrait user={editing ? { ...user, image: photo } : user} size={56} />
      <Pressable disabled={busy} style={styles.button} onPress={() => { select(user.image ?? null); edit(!editing); }}>
        <Text style={styles.label}>{editing ? 'Cancel' : 'Edit avatar'}</Text>
      </Pressable>
    </View>
    {editing && <>
      <View style={styles.row}>
        {portraits.map(({ path, label }) => <Pressable key={path} disabled={busy} accessibilityLabel={label}
          accessibilityRole="button" accessibilityState={{ selected: path === selected }}
          style={[styles.choice, path === selected && styles.active]} onPress={() => select(path)}>
          <Portrait user={{ id: user.id, image: path }} size={44} />
        </Pressable>)}
      </View>
      <View style={styles.row}>
        <Pressable disabled={busy} style={styles.button} onPress={pick}><Text style={styles.label}>Choose photo</Text></Pressable>
        {photo && <Pressable disabled={busy} style={styles.button} onPress={() => select(null)}><Text style={styles.label}>Remove</Text></Pressable>}
        <Pressable disabled={busy || photo === (user.image ?? null)} style={[styles.button, styles.active]} onPress={save}>
          <Text style={styles.label}>{busy ? 'Please wait…' : 'Save avatar'}</Text>
        </Pressable>
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8, marginVertical: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  choice: { padding: 3, borderRadius: 25 },
  button: { paddingHorizontal: 13, minHeight: 44, justifyContent: 'center', borderRadius: 16, backgroundColor: colors.chip },
  active: { backgroundColor: colors.accent },
  label: { fontWeight: '600', color: colors.ink },
});
