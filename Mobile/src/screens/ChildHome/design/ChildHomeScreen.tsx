import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../../shared/domain/dates';
import { dataActions } from '../../../shared/store/data';
import { useAppDispatch } from '../../../shared/store/hooks';
import { IconButton } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { AlarmList } from '../AlarmList';
import { ConnectionCard } from '../ConnectionCard';
import { useChildHome } from '../logic/useChildHome';
import { Schedule } from '../Schedule';
import { TimeLeft } from '../TimeLeft';

/** A child's first screen: the day, what is allowed, and who is supervising. */
export function ChildHomeScreen() {
  const { t, i18n } = useTranslation('childHome');
  const dispatch = useAppDispatch();
  const model = useChildHome();
  return (
    <Screen
      testID="home-screen"
      title={t('greeting', { name: model.name })}
      subtitle={formatDate(model.today, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
      action={<IconButton icon={Bell} label={t('notifications')} onPress={() => router.push('/notifications')} testID="home-notifications" />}
    >
      {model.rejected ? (
        <Notice tone="coral" message={model.rejected} actionLabel={t('common:dismiss')} onAction={() => dispatch(dataActions.dismissedRejections())} />
      ) : null}
      {model.pending ? <Notice tone="primary" message={t('common:pending', { count: model.pending })} /> : null}
      <TimeLeft model={model} />
      <Schedule model={model} />
      <AlarmList alarms={model.alarms} recent={model.recent} />
      <ConnectionCard connection={model.connection} unreachable={model.unreachable} syncedAt={model.syncedAt} />
    </Screen>
  );
}
