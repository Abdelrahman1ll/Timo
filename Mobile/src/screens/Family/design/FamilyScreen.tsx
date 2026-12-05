import { router } from 'expo-router';
import { Smartphone, UserRound, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { formatDate, toLocalDate, toLocalTime } from '../../../shared/domain/dates';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button } from '../../../shared/ui/controls';
import { Empty, Notice } from '../../../shared/ui/feedback';
import { Card, ListItem, Row, Screen, Section } from '../../../shared/ui/layout';
import { InviteCard } from '../InviteCard';
import { useFamily } from '../logic/useFamily';

export function FamilyScreen() {
  const { t, i18n } = useTranslation('family');
  const { colors } = useTheme();
  const model = useFamily();
  const when = (at: string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  return (
    <Screen testID="family-screen" back title={t('title')} subtitle={t('subtitle')}>
      {model.offline ? <Notice testID="family-offline" message={t('offline')} /> : null}
      {model.failure ? <Notice testID="family-failure" tone="coral" message={model.failure} /> : null}
      {model.requests.length ? (
        <Section title={t('requests')}>
          {model.requests.map((request) => (
            <Card key={request.id}>
              <AppText variant="heading">{t('requestFrom', { name: request.childName, email: request.childEmail })}</AppText>
              <AppText tone="muted">{t('requestDevice', { device: request.deviceName })}</AppText>
              <Row>
                <Button testID={`approve-${request.id}`} label={t('approve')} disabled={model.deciding} onPress={() => void model.decide(request.id, true)} />
                <Button testID={`reject-${request.id}`} kind="danger" label={t('reject')} disabled={model.deciding} onPress={() => void model.decide(request.id, false)} />
              </Row>
            </Card>
          ))}
        </Section>
      ) : null}
      <Section title={t('invite')}>
        <InviteCard invite={model.invite} expired={model.expired} creating={model.creating} onCreate={() => void model.createCode()} />
      </Section>
      <Section title={t('children')}>
        {model.children.length ? <AppText tone="muted">{t('childrenHint')}</AppText> : null}
        {model.children.length ? (
          model.children.map((child) => (
            <ListItem
              key={child.id}
              testID={`child-${child.id}`}
              onPress={() => router.push({ pathname: '/child-control', params: { id: child.id } })}
              leading={child.device ? <Smartphone size={22} color={colors.primary} /> : <UserRound size={22} color={colors.muted} />}
              title={child.name}
              subtitle={child.device ? t('lastSeen', { device: child.device.name, when: when(child.device.lastSeenAt) }) : t('noDevice')}
              trailing={
                <Button
                  testID={`remove-${child.id}`}
                  kind="plain"
                  label={model.removing === child.id ? t('confirmRemove') : t('remove')}
                  onPress={() => void model.remove(child.id)}
                />
              }
            />
          ))
        ) : (
          <Empty icon={Users} message={t('noChildren')} />
        )}
      </Section>
    </Screen>
  );
}
