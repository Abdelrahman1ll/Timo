import { useTranslation } from 'react-i18next';
import { AppText, Button, Input } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen } from '../../../shared/ui/layout';
import { useConnect } from '../logic/useConnect';
import { QrScanner } from '../QrScanner';

export function ConnectScreen() {
  const { t } = useTranslation('connect');
  const model = useConnect();
  const { state } = model;
  return (
    <Screen testID="connect-screen" back title={t('title')} subtitle={t('subtitle')}>
      {model.offline ? <Notice testID="connect-offline" message={t('offline')} /> : null}
      {model.failure ? <Notice testID="connect-failure" tone="coral" message={model.failure} /> : null}
      {state?.status === 'CONNECTED' ? (
        <Card testID="connected">
          <AppText variant="title">{t('connected', { name: state.parentName })}</AppText>
          <AppText tone="muted">{t('connectedHint')}</AppText>
        </Card>
      ) : state?.status === 'PENDING' ? (
        <Card testID="waiting">
          <AppText variant="heading">{t('waiting', { name: state.parentName })}</AppText>
          <Button testID="cancel-request" kind="secondary" label={t('cancel')} onPress={() => void model.cancel(state.requestId)} />
        </Card>
      ) : (
        <Card>
          <AppText tone="muted">{t('intro')}</AppText>
          <QrScanner open={model.scanning} onOpen={model.setScanning} onScanned={(data) => void model.scanned(data)} />
          <Input
            testID="code-input"
            label={t('code')}
            value={model.input}
            onChangeText={model.setInput}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={11}
            onSubmitEditing={() => void model.submit()}
          />
          <Button testID="send-code" kind="secondary" label={t('connect')} loading={model.busy} onPress={() => void model.submit()} />
        </Card>
      )}
    </Screen>
  );
}
