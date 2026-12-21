import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { API_BASE_URL, authClient } from '../lib/auth-client';
import { colors } from '../lib/theme';

const origin = new URL(API_BASE_URL).origin;

export function Workspace({ userId }: { userId: string }) {
  const { refetch } = authClient.useSession();
  const browser = useRef<WebView>(null);
  const [source, setSource] = useState<{ uri: string; headers: Record<string, string> }>();
  const [failed, setFailed] = useState(false);
  const [back, setBack] = useState(false);
  function open(view: string) {
    setFailed(false);
    setBack(false);
    setSource({
      uri: API_BASE_URL + '/api/mobile/workspace?view=' + view,
      headers: { Cookie: authClient.getCookie(), 'X-Teag-Workspace': userId },
    });
  }
  function close() {
    setSource(undefined);
    void refetch();
  }
  function goBack() {
    if (back && !failed) browser.current?.goBack();
    else close();
  }
  return <View style={styles.section}>
    <Pressable style={styles.button} onPress={() => open('dashboard')}><Text style={styles.label}>QR codes & scan analytics ›</Text></Pressable>
    <Pressable style={styles.button} onPress={() => open('link-pages')}><Text style={styles.label}>Edit link pages ›</Text></Pressable>
    {source && <Modal animationType="slide" onRequestClose={goBack}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.sheet }}>
        <View style={styles.bar}>
          <Pressable disabled={!back} style={styles.button} onPress={goBack}><Text style={styles.label}>{back ? '‹ Back' : 'teag.me'}</Text></Pressable>
          <Pressable style={styles.button} onPress={close}><Text style={styles.label}>Done</Text></Pressable>
        </View>
        {failed ? <View style={styles.section}>
          <Text>Couldn’t open your workspace. Check your connection and sign-in.</Text>
          <Pressable style={styles.button} onPress={() => open(source.uri.endsWith('link-pages') ? 'link-pages' : 'dashboard')}><Text style={styles.label}>Retry</Text></Pressable>
        </View> : <WebView ref={browser} source={source} incognito startInLoadingState
          thirdPartyCookiesEnabled={false} allowFileAccess={false}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={({ url }) => {
            if (url.startsWith(origin + '/auth/')) { setFailed(true); return false; }
            return url.startsWith(origin + '/') || url === 'about:blank';
          }}
          onNavigationStateChange={state => setBack(state.canGoBack)}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
        />}
      </SafeAreaView>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  section: { paddingVertical: 12, paddingHorizontal: 4, gap: 8 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', padding: 8 },
  button: { backgroundColor: colors.chip, padding: 14, borderRadius: 14 },
  label: { color: colors.ink, fontWeight: '600' },
});
