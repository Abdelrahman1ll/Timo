import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { splitMinutes } from '../../shared/domain/dates';
import { space } from '../../shared/theme/tokens';
import { AppText, Button } from '../../shared/ui/controls';
import { Progress } from '../../shared/ui/feedback';
import { Card, Row } from '../../shared/ui/layout';
import type { useScreenTime } from './logic/useScreenTime';

export function LimitList({
  entries,
  measured,
  onAllow,
}: {
  entries: ReturnType<typeof useScreenTime>['limits'];
  measured: boolean;
  onAllow: (id: string) => void;
}) {
  const { t } = useTranslation('screenTime');
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  return (
    <>
      {entries.map(({ limit, status, exceptionsLeft }) => {
        const spent = measured && status!.remaining === 0;
        return (
          <Card key={limit.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <AppText variant="heading">{status!.name}</AppText>
              <AppText variant="label" tone={spent ? 'coral' : 'muted'}>
                {spent ? t('reached') : measured ? t('left', { left: time(status!.remaining), total: time(status!.allowance) }) : time(status!.allowance)}
              </AppText>
            </Row>
            {measured ? <Progress value={status!.allowance ? status!.used / status!.allowance : 1} tone={spent ? 'coral' : 'primary'} /> : null}
            {limit.allowExceptions && (spent || !measured) && exceptionsLeft > 0 ? (
              <View style={{ gap: space.xs }}>
                <Button kind="secondary" label={t('allow', { count: limit.exceptionMinutes })} onPress={() => onAllow(limit.id)} testID={`allow-${status!.name}`} />
                <AppText variant="caption" tone="muted">
                  {t('allowLeft', { count: exceptionsLeft })}
                </AppText>
              </View>
            ) : null}
          </Card>
        );
      })}
    </>
  );
}
