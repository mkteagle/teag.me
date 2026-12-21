import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CreateScreen } from './CreateScreen';
import { HistoryScreen } from './HistoryScreen';
import { ResultSheet } from './ResultSheet';
import { ScannerActions, ScannerHeader, ScannerViewfinder } from './scanner-surface';
import { createHistoryEntry } from '../lib/history';
import { parseScan } from '../lib/parseScan';
import { colors } from '../lib/theme';
import type { useProSubscription } from '../lib/storekit';
import type { ShotKey } from '../shot';

const noop = () => {};
const rejectAccountChange = async () => false;

export function ShotHarness({ shot, onPhotos, subscription }: {
  shot: ShotKey;
  onPhotos: () => Promise<void>;
  subscription: ReturnType<typeof useProSubscription>;
}) {
  const openedPicker = useRef(false);
  const [entries] = useState(() => [
    createHistoryEntry(parseScan('https://example.com/menu'), 'camera'),
    createHistoryEntry(parseScan('https://example.org/trail-map'), 'photo'),
    createHistoryEntry(parseScan('https://example.net/events'), 'created'),
  ].flatMap(entry => entry ? [entry] : []));

  useEffect(() => {
    if (shot !== 'photo' || openedPicker.current) return;
    openedPicker.current = true;
    void onPhotos();
  }, [onPhotos, shot]);

  if (shot === 'create') {
    return (
      <CreateScreen
        signedIn
        initialUrl="example.com/menu"
        initialTracked
        onSignIn={noop}
        onCreated={noop}
        onClose={noop}
      />
    );
  }

  if (shot === 'history') {
    return (
      <HistoryScreen
        entries={entries}
        user={{ id: 'demo', name: 'Demo account', email: 'demo@example.com' }}
        sync={{ state: 'synced', total: entries.length, limit: 100, plan: 'FREE' }}
        subscription={subscription}
        onBack={noop}
        onDelete={noop}
        onClear={noop}
        onSignIn={noop}
        onEmailAuth={rejectAccountChange}
        onSignOut={noop}
        onDeleteAccount={rejectAccountChange}
        onSync={noop}
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScannerHeader onPhotos={onPhotos} />
      <ScannerViewfinder>
        <View style={styles.scene}>
          <View style={styles.qrCard}>
            <Image source={require('../assets/sample-qr.png')} style={styles.qr} />
          </View>
        </View>
      </ScannerViewfinder>
      {shot === 'link' ? (
        <ResultSheet scan={parseScan('https://example.com/menu')} copied={false} onOpen={noop} onCopy={noop} onScanAnother={noop} />
      ) : (
        <ScannerActions hint="Point at a QR code" onCreate={noop} onHistory={noop} onAccount={noop} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.phoneBody },
  scene: { ...StyleSheet.absoluteFill, backgroundColor: '#111317', alignItems: 'center', justifyContent: 'center' },
  qrCard: { width: 188, height: 188, borderRadius: 20, backgroundColor: colors.pureWhite, alignItems: 'center', justifyContent: 'center' },
  qr: { width: 150, height: 150 },
});
