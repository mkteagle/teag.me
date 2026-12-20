import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type ScannerEntry = { kind: 'scanner' } | { kind: 'scan'; value: string };

export const nativeScannerEntry = Platform.OS === 'ios' || Platform.OS === 'android'
  ? requireOptionalNativeModule<{
      takePendingEntry(): ScannerEntry | null;
      addListener(event: 'onScannerEntry', listener: () => void): { remove(): void };
    }>('TeagScannerEntry')
  : null;
