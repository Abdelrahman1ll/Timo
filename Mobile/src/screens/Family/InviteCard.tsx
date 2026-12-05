import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { toLocalTime } from '../../shared/domain/dates';
import { space } from '../../shared/theme/tokens';
import { AppText, Button } from '../../shared/ui/controls';
import { Card } from '../../shared/ui/layout';

/** What a pairing QR code holds; the child's scanner accepts nothing else. */
export const qrContent = (code: string) => `timo-pair:${code}`;

export function InviteCard({
  invite,
  expired,
  creating,
  onCreate,
}: {
  invite?: { code: string; expiresAt: string };
  expired: boolean;
  creating: boolean;
  onCreate: () => void;
}) {
  const { t } = useTranslation('family');
  const live = invite && !expired;
  return (
    <Card>
      <AppText tone="muted">{t('inviteHint')}</AppText>
      {live ? (
        <View style={{ alignItems: 'center', gap: space.md }}>
          {/* A white margin keeps the code scannable in the dark theme. */}
          <View accessible accessibilityLabel={t('qrLabel')} style={{ backgroundColor: '#FFFFFF', padding: space.md }}>
            <QRCode value={qrContent(invite.code)} size={200} />
          </View>
          <AppText variant="numeral" testID="pair-code" selectable>
            {`${invite.code.slice(0, 4)}-${invite.code.slice(4)}`}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('expires', { time: toLocalTime(new Date(invite.expiresAt)) })}
          </AppText>
        </View>
      ) : expired ? (
        <AppText tone="coral">{t('expired')}</AppText>
      ) : null}
      <Button testID="create-code" kind={live ? 'secondary' : 'primary'} label={live ? t('renew') : t('create')} loading={creating} onPress={onCreate} />
    </Card>
  );
}
