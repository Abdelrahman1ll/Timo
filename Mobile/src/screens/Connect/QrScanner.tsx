import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { radius, space } from '../../shared/theme/tokens';
import { Button } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';

/** The camera is mounted only while the user is scanning. */
export function QrScanner({ open, onOpen, onScanned }: { open: boolean; onOpen: (open: boolean) => void; onScanned: (data: string) => void }) {
  const { t } = useTranslation('connect');
  const [permission, requestPermission] = useCameraPermissions();
  const start = async () => {
    if (!permission?.granted) await requestPermission();
    onOpen(true);
  };
  if (!open) return <Button testID="scan" label={t('scan')} onPress={() => void start()} />;
  return (
    <View style={{ gap: space.sm }}>
      {permission?.granted ? (
        <View style={{ height: 280, borderRadius: radius.card, overflow: 'hidden' }}>
          <CameraView
            testID="camera"
            style={{ flex: 1 }}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => onScanned(data)}
          />
        </View>
      ) : (
        <Notice testID="camera-needed" message={t('cameraNeeded')} />
      )}
      <Button testID="stop-scan" kind="secondary" label={t('stopScan')} onPress={() => onOpen(false)} />
    </View>
  );
}
