import { useEffect, useState } from 'react';
import { Alert, AppState, Image, Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requireOptionalNativeModule } from 'expo';
import { scanFromURLAsync } from 'expo-camera';
import { colors, MONO } from '../lib/theme';

const native = requireOptionalNativeModule<{
  initializeChallenge(): Promise<boolean>;
  challengeDay(): number;
  customChallenge(): { question: string; answer: string } | null;
  challengeEnabled(): boolean;
  challengeAllowed(): boolean;
  setChallengeEnabled(enabled: boolean): Promise<boolean>;
  challengeImage(text: string): Promise<string>;
}>('TeagScannerEntry');

const riddles = [
  ['What has keys and a space bar but no doors?', 'A keyboard.'],
  ['What gets wetter as it dries?', 'A towel.'],
  ['What has a neck but no head and wears a cap?', 'A bottle.'],
  ['What has cities, rivers and roads but no people, water or cars?', 'A map.'],
  ['What has a thumb and four fingers but no bones?', 'A glove.'],
  ['What can travel around the world while staying in one corner?', 'A postage stamp.'],
  ['What disappears the moment you say its name?', 'Silence.'],
  ['What has a face and hands but no arms?', 'A clock.'],
  ['What has one eye and a long tail of thread?', 'A needle.'],
  ['What can fill a room without taking up any space?', 'Light.'],
  ['What has teeth but never bites and runs through hair?', 'A comb.'],
  ['The more you take, the more you leave behind. What are they?', 'Footsteps.'],
  ['What belongs to you but other people say it more often?', 'Your name.'],
  ['I have three square eyes, no mouth and a message for your camera. What am I?', 'A QR code.'],
];

export const challengeDay = () => native?.challengeDay?.() ?? 0;

export async function initializeChallenge() {
  if (!native?.initializeChallenge || !await native.initializeChallenge()) return;
  if (Number(Platform.Version) >= 33 && !native.challengeAllowed()) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (result === PermissionsAndroid.RESULTS.GRANTED) await native.setChallengeEnabled(true);
  }
}

export function ChallengeScreen({ onBack }: { onBack: () => void }) {
  const size = Math.min(260, useWindowDimensions().width - 64);
  const [day, setDay] = useState(challengeDay);
  const [custom, setCustom] = useState(() => native?.customChallenge());
  const prompt = custom?.question ?? riddles[day - 1]?.[0];
  const solution = custom?.answer ?? riddles[day - 1]?.[1];
  const [enabled, setEnabled] = useState(() => !!native?.challengeEnabled() && native.challengeAllowed());
  const [uri, setUri] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setDay(challengeDay());
      setCustom(native?.customChallenge());
      setEnabled(!!native?.challengeEnabled() && native.challengeAllowed());
    };
    const sub = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 60000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);

  useEffect(() => {
    let active = true;
    setUri('');
    setQuestion('');
    setAnswer(false);
    setError(false);
    if (day) native?.challengeImage(prompt)
      .then(path => { if (active) setUri(path); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [day, prompt, solution]);

  async function toggle(value: boolean) {
    if (!native || busy) return;
    setBusy(true);
    try {
      if (value && !native.challengeAllowed()) {
        Alert.alert('Notifications are blocked', 'Allow notifications in Android settings, then turn on daily reminders here.', [
          { text: 'Cancel' }, { text: 'Settings', onPress: () => void Linking.openSettings() },
        ]);
      } else {
        setEnabled(await native.setChallengeEnabled(value));
      }
    } catch {
      Alert.alert('Could not update reminders', 'Please try again.');
    } finally { setBusy(false); }
  }

  async function scan() {
    setBusy(true);
    try {
      const [result] = await scanFromURLAsync(uri, ['qr']);
      if (!result?.data) throw new Error();
      setQuestion(result.data);
    } catch {
      Alert.alert('Could not scan this code', 'Try again or scan the image with a second device.');
    } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.phoneBody }}>
      <ScrollView contentContainerStyle={styles.body}>
        <Pressable onPress={onBack} hitSlop={12}><Text style={styles.link}>‹ Back</Text></Pressable>
        <Text style={styles.label}>14-DAY QR CHALLENGE</Text>
        <Text style={styles.title}>{day ? 'Mystery code ' + day : 'Challenge complete'}</Text>
        {!!day && <>
          {error && <Text style={styles.copy}>Reopen the challenge to retry loading the code.</Text>}
          {!!uri && <Image accessibilityLabel="Today’s mystery QR code" style={[styles.image, { width: size, height: size }]} source={{ uri }} />}
          {!!question && <Text style={styles.question}>{question}</Text>}
          {answer ? <Text style={styles.question}>{solution}</Text> :
            <Pressable accessibilityRole="button" style={styles.action} disabled={!uri || busy}
              onPress={() => question ? setAnswer(true) : void scan()}>
              <Text style={styles.actionText}>{question ? 'Reveal answer' : 'Scan this code'}</Text>
            </Pressable>}
          <View style={styles.row}>
            <Text style={styles.actionText}>Daily reminders</Text>
            <Switch accessibilityLabel="Daily reminders" disabled={busy} value={enabled} onValueChange={toggle} />
          </View>
          <Text style={styles.copy}>{day === 14 ? 'Last code! Reminders end today.' : 'Get daily riddles and updates from teag.me through day 14. You can still play with reminders off.'}</Text>
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 24, gap: 16 },
  link: { color: colors.accentInk, fontSize: 17, fontWeight: '600' },
  label: { color: colors.accentInk, fontFamily: MONO, letterSpacing: 1, marginTop: 12 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '700' },
  image: { alignSelf: 'center', borderRadius: 16 },
  question: { color: colors.ink, fontSize: 20, textAlign: 'center', fontWeight: '600' },
  action: { backgroundColor: colors.accent, alignItems: 'center', padding: 16, borderRadius: 16 },
  actionText: { color: colors.ink, fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  copy: { fontSize: 15, lineHeight: 21, color: colors.muted },
});
