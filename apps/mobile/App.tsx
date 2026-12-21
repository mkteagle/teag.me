import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  CameraView,
  useCameraPermissions,
  scanFromURLAsync,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';

import { colors, MONO } from './lib/theme';
import { parseScan, type Scan } from './lib/parseScan';
import { LogoTile, Wordmarks } from './components/branding';
import { ScannerActions, ScannerHeader, ScannerViewfinder } from './components/scanner-surface';
import { ResultSheet } from './components/ResultSheet';
import { ChallengeScreen, initializeChallenge } from './components/Challenge';
import { HistoryScreen } from './components/HistoryScreen';
import { CreateScreen } from './components/CreateScreen';
import { SafetyTeaser } from './components/SafetyTeaser';
import { ShotHarness } from './components/ShotHarness';
import { SHOT } from './shot';
import { createHistoryEntry, useScanHistory, type CaptureSource } from './lib/history';
import { authClient, signInWithEmail, signInWithProvider, signUpWithEmail, type Preference, type SocialProvider } from './lib/auth-client';
import { clearCloudHistory, deleteCloudEntry, loadHistoryPage, syncHistory, type HistoryPage, type SyncSummary } from './lib/history-sync';
import { useProSubscription } from './lib/storekit';
import { capture, identify, resetAnalytics } from './lib/analytics';
import { cameraWebFallback, getTeagMeQrId, isAndroidScannerLink, isCameraUniversalLink, openScanLink, resolveScan } from './lib/resolveScan';
import { nativeScannerEntry } from './lib/scanner-entry';
import type { GeneratedQr } from './lib/qr-generator';

const ACCENT = colors.accent;
const IDLE_SYNC: SyncSummary = { state: 'idle', total: 0, limit: 0, plan: 'FREE' };

export default function App() {
  const session = authClient.useSession();
  const userId = session.data?.user?.id;
  const subscription = useProSubscription(userId);
  const [permission, requestPermission, checkPermission] = useCameraPermissions();
  const [appState, setAppState] = useState(AppState.currentState);
  const [scan, setScan] = useState<Scan | null>(null);
  const [scanOpenUrl, setScanOpenUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [showTeaser, setShowTeaser] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [noQrFound, setNoQrFound] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [challengeRevision, setChallengeRevision] = useState(0);
  useEffect(() => {
    if (!SHOT && appState === 'active' && Platform.OS === 'android') {
      void initializeChallenge().catch(() => capture('challenge_setup_failed'));
    }
  }, [appState]);
  const [showHistory, setShowHistory] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [openAccountOnHistory, setOpenAccountOnHistory] = useState(false);
  const { entries: history, ready: historyReady, update: updateHistory } = useScanHistory(userId);
  const [accountSync, setAccountSync] = useState<{
    userId: string;
    summary: SyncSummary;
    nextPage: HistoryPage | null;
    loadingPage?: boolean;
  } | null>(null);
  const currentSync = accountSync?.userId === userId ? accountSync : null;
  const sync = currentSync?.summary ?? IDLE_SYNC;
  const syncing = useRef(new Set<string>());
  const scannerOpened = useRef(false);
  const previewRevision = useRef(0);
  const lastUniversalLink = useRef<{ id: string; time: number } | null>(null);
  const initialLinkHandled = useRef(false);
  // Guards against the camera firing onBarcodeScanned dozens of times per second.
  const locked = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppState(state);
      if (state === 'active') void checkPermission().catch(() => {});
    });
    return () => subscription.remove();
  }, [checkPermission]);

  useEffect(() => {
    if (session.isPending) return;
    if (userId) identify(userId);
    else resetAnalytics();
  }, [userId, session.isPending]);

  useEffect(() => {
    if (SHOT || scannerOpened.current || !historyReady || session.isPending) return;
    scannerOpened.current = true;
    capture('scanner_opened', { saved_link_count: history.length });
  }, [history.length, historyReady, session.isPending]);

  const runSync = useCallback(async () => {
    if (!userId || !historyReady || syncing.current.has(userId)) return;
    syncing.current.add(userId);
    setAccountSync((current) => ({
      userId,
      summary: { ...(current?.userId === userId ? current.summary : IDLE_SYNC), state: 'syncing' },
      nextPage: current?.userId === userId ? current.nextPage : null,
    }));
    try {
      await updateHistory(async (entries) => {
        const result = await syncHistory(userId, entries);
        setAccountSync((current) => current?.userId === userId
          ? { userId, summary: result.summary, nextPage: result.nextPage } : current);
        capture('cloud_history_synced', {
          state: result.summary.state,
          total: result.summary.total,
          plan: result.summary.plan,
        });
        return result.entries;
      });
    } catch {
      setAccountSync((current) => current?.userId === userId ? { ...current, summary: { ...current.summary, state: 'error' } } : current);
      capture('cloud_history_sync_failed');
    } finally {
      syncing.current.delete(userId);
    }
  }, [historyReady, updateHistory, userId]);

  useEffect(() => {
    void runSync();
  }, [runSync, subscription.isPro]);

  const saveScan = useCallback((value: Scan, source: CaptureSource) => {
    const entry = createHistoryEntry(value, source);
    if (!entry) return;
    void updateHistory((current) => [entry, ...current])
      .then(runSync)
      .catch(() => capture('history_save_failed'));
  }, [runSync, updateHistory]);

  const loadOlder = useCallback(async () => {
    const next = currentSync?.nextPage;
    if (!userId || !next || sync.state === 'error' || syncing.current.has(userId)) return;
    syncing.current.add(userId);
    setAccountSync((current) => current?.userId === userId ? { ...current, loadingPage: true } : current);
    try {
      await updateHistory(async (entries) => {
        let result = await loadHistoryPage(userId, entries, next);
        while (result.nextPage && result.entries.length === entries.length) {
          result = await loadHistoryPage(userId, result.entries, result.nextPage);
        }
        setAccountSync((current) => current?.userId === userId
          ? { ...current, nextPage: result.nextPage } : current);
        return result.entries;
      });
    } catch {
      setAccountSync((current) => current?.userId === userId
        ? { ...current, summary: { ...current.summary, state: 'error' } } : current);
    } finally {
      syncing.current.delete(userId);
      setAccountSync((current) => current?.userId === userId ? { ...current, loadingPage: false } : current);
    }
  }, [currentSync?.nextPage, sync.state, updateHistory, userId]);

  const presentScan = useCallback(async (
    scannedValue: Scan,
    source: CaptureSource,
    entryPoint?: 'iphone_camera' | 'android_app_link' | 'lock_screen',
  ) => {
    const revision = ++previewRevision.current;
    const invocationId = entryPoint && getTeagMeQrId(scannedValue)
      ? [Date.now().toString(36), Math.random().toString(36).slice(2).padEnd(10, '0'), Math.random().toString(36).slice(2).padEnd(10, '0')].join('-')
      : undefined;
    const nextScan = await resolveScan(scannedValue, invocationId);
    if (previewRevision.current !== revision) return false;
    const resolvedTeagMeLink = nextScan.raw !== scannedValue.raw;
    setScan(nextScan);
    setScanOpenUrl(invocationId && !resolvedTeagMeLink ? cameraWebFallback(scannedValue, invocationId) : null);
    capture('qr_code_scanned', {
      kind: nextScan.kind,
      source,
      resolved_teag_me_link: resolvedTeagMeLink,
      ...(entryPoint ? { entry_point: entryPoint } : {}),
    });
    saveScan(nextScan, source);
    return true;
  }, [saveScan]);

  const handleScanned = useCallback((result: BarcodeScanningResult) => {
    if (locked.current) return;
    locked.current = true;
    void presentScan(parseScan(result.data), 'camera');
  }, [presentScan]);

  const resetScanner = useCallback(() => {
    previewRevision.current++;
    setPhotoUri(null);
    setScan(null);
    setScanOpenUrl(null);
    setCopied(false);
    setNoQrFound(false);
    setDecoding(false);
    locked.current = false;
  }, []);

  const reset = useCallback(() => {
    capture('scan_another_selected');
    resetScanner();
  }, [resetScanner]);

  useEffect(() => {
    if (SHOT || (Platform.OS !== 'ios' && Platform.OS !== 'android') || !historyReady) return;
    let active = true;
    let handledLiveLink = false;

    function openScanner() {
      resetScanner();
      setShowChallenge(false);
      setShowCreate(false);
      setShowHistory(false);
      setOpenAccountOnHistory(false);
      setShowTeaser(false);
    }

    function showExternalScan(value: string, entryPoint: 'iphone_camera' | 'android_app_link' | 'lock_screen') {
      openScanner();
      locked.current = true;
      void presentScan(parseScan(value), 'camera', entryPoint);
    }

    function handleUrl(url: string | null) {
      if (!active || !url) return;
      if (Platform.OS === 'android' && url === 'teagme-scanner://challenge') {
        openScanner();
        setChallengeRevision(value => value + 1);
        setShowChallenge(true);
        return;
      }
      if (url === 'teagme-scanner://scan') {
        if (!handleNativeEntry()) openScanner();
        return;
      }
      if (!isCameraUniversalLink(url)) {
        if (Platform.OS === 'android' && isAndroidScannerLink(url)) void openScanLink(url).catch(() => {});
        return;
      }
      const id = getTeagMeQrId(parseScan(url));
      const time = Date.now();
      if (!id || (lastUniversalLink.current?.id === id && time - lastUniversalLink.current.time < 2_000)) return;
      lastUniversalLink.current = { id, time };
      showExternalScan(url, Platform.OS === 'android' ? 'android_app_link' : 'iphone_camera');
    }

    function handleNativeEntry() {
      const entry = nativeScannerEntry?.takePendingEntry();
      if (!entry || !active) return false;
      if (entry.kind === 'scan') showExternalScan(entry.value, 'lock_screen');
      else openScanner();
      return true;
    }

    const linking = Linking.addEventListener('url', ({ url }) => {
      handledLiveLink = true;
      handleUrl(url);
    });
    const native = Platform.OS === 'ios' ? nativeScannerEntry?.addListener('onScannerEntry', handleNativeEntry) : undefined;
    const openedNative = Platform.OS === 'ios' && handleNativeEntry();
    if (!initialLinkHandled.current) {
      void Linking.getInitialURL().then((url) => {
        if (!active) return;
        initialLinkHandled.current = true;
        if (!handledLiveLink && !openedNative) handleUrl(url ?? null);
      }).catch(() => {});
    }

    return () => {
      active = false;
      linking.remove();
      native?.remove();
    };
  }, [historyReady, presentScan, resetScanner]);

  // Decode a QR straight from a saved/screenshot image — no camera needed.
  // The OS barcode detector (Apple Vision on iOS, ML Kit on Android) reads it
  // on-device; nothing leaves the phone.
  const pickFromLibrary = useCallback(async () => {
    if (locked.current) return;
    locked.current = true;
    let revision = previewRevision.current;
    let foundCode = false;
    setNoQrFound(false);
    capture('photo_scan_started');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (revision !== previewRevision.current) return;
      if (result.canceled || !result.assets?.length) {
        capture('photo_scan_cancelled');
        return;
      }

      setDecoding(true);
      const { uri } = result.assets[0];
      const found = await scanFromURLAsync(uri, ['qr']);
      if (revision !== previewRevision.current) return;
      if (!found[0]) {
        setNoQrFound(true);
        capture('photo_scan_no_qr');
        return;
      }

      const presenting = presentScan(parseScan(found[0].data), 'photo');
      revision = previewRevision.current;
      if (!await presenting || revision !== previewRevision.current) return;
      setPhotoUri(uri);
      foundCode = true;
    } catch {
      if (revision === previewRevision.current) {
        setNoQrFound(true);
        capture('photo_scan_failed');
      }
    } finally {
      if (revision === previewRevision.current) {
        if (!foundCode) locked.current = false;
        setDecoding(false);
      }
    }
  }, [presentScan]);

  const enableCamera = useCallback(async () => {
    capture('camera_permission_requested');
    try {
      if (permission?.canAskAgain === false) {
        await Linking.openSettings();
        return;
      }
      const result = await requestPermission();
      capture('camera_permission_resolved', { granted: result.granted });
    } catch {
      capture('camera_permission_failed');
    }
  }, [permission?.canAskAgain, requestPermission]);

  const deleteHistoryEntry = useCallback(async (clientId: string) => {
    try {
      await updateHistory(async (current) => {
        const target = current.find((entry) => entry.clientId === clientId);
        if (userId && target?.serverId) await deleteCloudEntry(userId, target.serverId);
        return current.filter((entry) => entry.clientId !== clientId);
      });
      void runSync();
      capture('history_link_deleted');
    } catch {
      Alert.alert('Could not delete', 'The link was kept. Please try again.');
    }
  }, [runSync, updateHistory, userId]);

  const clearHistory = useCallback(async () => {
    try {
      await updateHistory(async () => {
        if (userId) await clearCloudHistory(userId);
        return [];
      });
      setAccountSync((current) => current && current.userId === userId
        ? { ...current, nextPage: null, summary: { ...current.summary, state: 'synced', total: 0 } } : current);
      capture('history_cleared');
    } catch {
      Alert.alert('Could not clear history', 'Please try again.');
    }
  }, [updateHistory, userId]);

  const handleSignIn = useCallback(async (provider: SocialProvider, preference: Preference) => {
    capture('account_sign_in_started', { method: provider });
    const result = await signInWithProvider(provider, preference);
    if (result.error) {
      capture('account_sign_in_failed', { method: provider });
      Alert.alert('Could not sign in', result.error.message || 'Please try again.');
    } else {
      capture('account_signed_in', { method: provider });
    }
  }, []);

  const handleEmailAuth = useCallback(async (mode: 'sign-in' | 'sign-up', values: { name: string; email: string; password: string; preference: Preference }) => {
    capture(mode === 'sign-up' ? 'account_create_started' : 'account_sign_in_started', { method: 'email' });
    const result = mode === 'sign-up'
      ? await signUpWithEmail(values.name, values.email, values.password, values.preference)
      : await signInWithEmail(values.email, values.password);
    if (result.error) {
      capture('account_auth_failed', { mode });
      Alert.alert(mode === 'sign-up' ? 'Could not create account' : 'Could not sign in', result.error.message || 'Check your details and try again.');
      return false;
    }
    capture(mode === 'sign-up' ? 'account_created' : 'account_signed_in', { method: 'email' });
    return true;
  }, []);

  const handleSignOut = useCallback(async () => {
    await authClient.signOut();
    capture('account_signed_out');
    resetAnalytics();
    setAccountSync(null);
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    const result = await authClient.deleteUser();
    if (result.error) {
      Alert.alert('Could not delete account', result.error.message || 'Please try again.');
      return false;
    }
    await updateHistory(() => []).catch(() => capture('history_save_failed'));
    setAccountSync(null);
    resetAnalytics();
    Alert.alert('Account deleted', 'Your teag.me account and synced data have been permanently deleted.');
    return true;
  }, [updateHistory]);

  const openAccount = useCallback(() => {
    capture('account_opened', { source: 'scanner_header' });
    setOpenAccountOnHistory(true);
    setShowHistory(true);
  }, []);

  const closeHistory = useCallback(() => {
    setOpenAccountOnHistory(false);
    setShowHistory(false);
  }, []);

  const handleCreated = useCallback((qr: GeneratedQr) => {
    saveScan(parseScan(qr.encodedUrl), 'created');
  }, [saveScan]);

  const signInFromCreate = useCallback(() => {
    setShowCreate(false);
    setOpenAccountOnHistory(true);
    setShowHistory(true);
  }, []);

  const open = useCallback(() => {
    if (scan?.kind === 'url') {
      void openScanLink(scanOpenUrl ?? scan.raw).then(
        () => capture('scan_result_opened', { kind: 'url' }),
        () => capture('scan_result_open_failed', { kind: 'url' }),
      );
    }
  }, [scan, scanOpenUrl]);

  const copy = useCallback(async () => {
    if (!scan) return;
    const toCopy = scan.kind === 'wifi' && scan.wifi?.password ? scan.wifi.password : scan.raw;
    await Clipboard.setStringAsync(toCopy);
    capture('scan_result_copied', { kind: scan.kind });
    setCopied(true);
  }, [scan]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showChallenge) setShowChallenge(false);
      else if (showCreate) setShowCreate(false);
      else if (showHistory) closeHistory();
      else if (showTeaser) setShowTeaser(false);
      else if (scan) reset();
      else return false;
      return true;
    });
    return () => back.remove();
  }, [closeHistory, reset, scan, showChallenge, showCreate, showHistory, showTeaser]);

  // Screenshot harness (no-op in production: SHOT is null). Placed after all
  // hooks so hook order stays stable when Fast Refresh swaps the flag.
  if (SHOT) return <><ShotHarness shot={SHOT} onPhotos={pickFromLibrary} subscription={subscription} /><StatusBar style="dark" /></>;

  if (showChallenge) return <><ChallengeScreen key={challengeRevision} onBack={() => setShowChallenge(false)} /><StatusBar style="dark" /></>;

  if (showCreate) {
    return (
      <>
        <CreateScreen
          signedIn={Boolean(session.data?.user)}
          onSignIn={signInFromCreate}
          onCreated={handleCreated}
          onClose={() => setShowCreate(false)}
        />
        <StatusBar style="dark" />
      </>
    );
  }

  if (showHistory) {
    return (
      <>
        <HistoryScreen
          onChallenge={() => setShowChallenge(true)}
          entries={history}
          onBack={closeHistory}
          openAccountOnMount={openAccountOnHistory}
          onDelete={deleteHistoryEntry}
          onClear={clearHistory}
          user={session.data?.user ?? null}
          sync={sync}
          onSignIn={handleSignIn}
          onEmailAuth={handleEmailAuth}
          onSignOut={handleSignOut}
          onDeleteAccount={handleDeleteAccount}
          onSync={runSync}
          onLoadOlder={currentSync?.nextPage ? loadOlder : undefined}
          loadingOlder={currentSync?.loadingPage}
          subscription={subscription}
        />
        <StatusBar style="dark" />
      </>
    );
  }

  // --- Loading permission state ---------------------------------------------
  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={ACCENT} />
        <StatusBar style="dark" />
      </View>
    );
  }

  // --- Camera permission screen ---------------------------------------------
  if (!permission.granted && !scan) {
    return (
      <SafeAreaView style={styles.permScreen}>
        <ScrollView contentContainerStyle={styles.permBody}>
          <LogoTile size={72} />
          <View style={styles.permWordmark}>
            <Wordmarks size={24} showMark={false} />
          </View>
          <Text style={styles.permLead}>Point your camera at any QR code.</Text>
          <Text style={styles.permSub}>QR images are decoded on your device.</Text>
          <Pressable
            style={({ pressed }) => [styles.enableBtn, pressed && styles.pressed]}
            onPress={enableCamera}
          >
            <Text style={styles.enableBtnText}>{permission.canAskAgain ? 'Enable camera' : 'Open camera settings'}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.createBtnOutline, pressed && styles.pressed]}
            onPress={() => { capture('create_opened', { source: 'permission_screen' }); setShowCreate(true); }}
          >
            <Text style={styles.createBtnOutlineText}>Create a QR code</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.photoBtnOutline, pressed && styles.pressed]}
            onPress={pickFromLibrary}
          >
            <Text style={styles.photoBtnOutlineText}>Scan a photo instead</Text>
          </Pressable>
          {noQrFound && (
            <Text style={styles.noQrText}>No QR code found in that image.</Text>
          )}
          <Pressable style={styles.photoBtnOutline} onPress={() => setShowHistory(true)}>
            <Text style={styles.photoBtnOutlineText}>View history</Text>
          </Pressable>
          <Text style={styles.permFootnote}>ON-DEVICE · NO ACCOUNT</Text>
        </ScrollView>
        {decoding && <DecodingOverlay />}
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.flex}>
      <ScannerHeader onPhotos={() => {
        if (scan) reset();
        void pickFromLibrary();
      }} />

      <ScannerViewfinder>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="contain" accessible={false} />
        ) : permission.granted && (Platform.OS !== 'android' || appState !== 'background') ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scan || !historyReady || showTeaser ? undefined : handleScanned}
          />
        ) : null}
      </ScannerViewfinder>

      {scan ? (
        <ResultSheet scan={scan} copied={copied} onOpen={open} onCopy={copy} onScanAnother={reset} />
      ) : (
        <ScannerActions
          hint={noQrFound ? 'No QR code found in that image.' : 'Point at a QR code'}
          onCreate={() => {
            capture('create_opened', { source: 'scanner' });
            setShowCreate(true);
          }}
          onHistory={() => {
            capture('history_opened', { saved_link_count: history.length });
            setShowHistory(true);
          }}
          account={session.data?.user}
          onAccount={openAccount}
        >
          {__DEV__ && (
            <Pressable style={styles.devToggle} onPress={() => setShowTeaser(true)}>
              <Text style={styles.devToggleText}>Preview safety check</Text>
            </Pressable>
          )}
        </ScannerActions>
      )}

      {decoding && <DecodingOverlay />}
      {showTeaser && <SafetyTeaser onClose={() => setShowTeaser(false)} />}
      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

function DecodingOverlay() {
  return (
    <View style={styles.decodingOverlay}>
      <ActivityIndicator color={ACCENT} size="large" />
      <Text style={styles.decodingText}>Reading image…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.phoneBody },
  pressed: { opacity: 0.85 },

  center: {
    flex: 1,
    backgroundColor: colors.phoneBody,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Permission screen
  permScreen: { flex: 1, backgroundColor: colors.phoneBody },
  permBody: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 34,
    paddingVertical: 20,
  },
  permWordmark: { marginTop: 28, marginBottom: 22 },
  permLead: {
    color: colors.ink,
    fontSize: 16,
    lineHeight: 25,
    fontWeight: '500',
    textAlign: 'center',
  },
  permSub: {
    color: colors.mutedLabel,
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 36,
  },
  enableBtn: {
    alignSelf: 'stretch',
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 15,
    alignItems: 'center',
    shadowColor: ACCENT,
    shadowOpacity: 0.36,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
  },
  enableBtnText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  photoBtnOutline: {
    alignSelf: 'stretch',
    marginTop: 12,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.sheetBorder,
  },
  photoBtnOutlineText: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  createBtnOutline: {
    alignSelf: 'stretch',
    marginTop: 12,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.sheetBorder,
  },
  createBtnOutlineText: { color: colors.accentInk, fontSize: 15, fontWeight: '700' },
  noQrText: {
    color: colors.orange,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 14,
  },
  permFootnote: {
    fontFamily: MONO,
    fontSize: 10.5,
    color: colors.faint,
    letterSpacing: 0.4,
    marginTop: 18,
  },

  decodingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,10,10,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  decodingText: {
    color: colors.pureWhite,
    fontSize: 15,
    fontWeight: '500',
  },
  devToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,138,61,0.4)',
  },
  devToggleText: {
    fontFamily: MONO,
    fontSize: 9,
    color: colors.orange,
    letterSpacing: 0.6,
  },
});
