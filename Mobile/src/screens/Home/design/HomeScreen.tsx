import { router } from 'expo-router';
import { Bell, CalendarCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate, splitMinutes, toLocalTime } from '../../../shared/domain/dates';
import { useAppDispatch, useAppSelector } from '../../../shared/store/hooks';
import { dataActions } from '../../../shared/store/data';
import { space } from '../../../shared/theme/tokens';
import { Bars } from '../../../shared/ui/charts';
import { AppText, Button, IconButton } from '../../../shared/ui/controls';
import { CheckCircle, Empty, Notice, Progress } from '../../../shared/ui/feedback';
import { Card, ListItem, Row, Screen, Section } from '../../../shared/ui/layout';
import { ChildHomeScreen } from '../../ChildHome/design/ChildHomeScreen';
import { DayHero } from '../DayHero';
import { useHome } from '../logic/useHome';

/** A child lands on a dashboard of their own. */
export function HomeScreen() {
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  return child ? <ChildHomeScreen /> : <PersonalHome />;
}

function PersonalHome() {
  const { t, i18n } = useTranslation('home');
  const dispatch = useAppDispatch();
  const home = useHome();
  const time = (minutes: number) => {
    const parts = splitMinutes(minutes);
    return parts.hours ? t('common:duration', parts) : t('common:minutesShort', { count: parts.minutes });
  };
  const stats = [
    { key: 'screen', value: home.screenMinutes === null ? '–' : time(home.screenMinutes), route: '/screen-time' as const },
    { key: 'focus', value: time(home.focusMinutes), route: '/focus' as const },
    { key: 'tasks', value: `${home.tasks.filter((x) => x.completed).length}/${home.tasks.length}`, route: '/tasks' as const },
    { key: 'habits', value: `${home.habitsDone}/${home.habitsTotal}`, route: '/habits' as const },
  ];

  return (
    <Screen
      testID="home-screen"
      title={t('greeting', { name: home.name })}
      subtitle={formatDate(home.today, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
      action={<IconButton icon={Bell} label={t('upcoming')} onPress={() => router.push('/notifications')} testID="home-notifications" />}
    >
      {home.rejected ? (
        <Notice tone="coral" message={home.rejected} actionLabel={t('common:dismiss')} onAction={() => dispatch(dataActions.dismissedRejections())} />
      ) : null}
      {home.offline ? <Notice message={t('common:offline')} /> : null}
      {home.pending ? <Notice tone="primary" message={t('common:pending', { count: home.pending })} /> : null}

      <DayHero score={home.score} blocks={home.blocks} nowMinutes={home.nowMinutes} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {stats.map((s) => (
          <Card key={s.key} style={{ flexBasis: '47%', flexGrow: 1 }}>
            <AppText variant="label" tone="muted" onPress={() => router.push(s.route)} testID={`home-stat-${s.key}`}>
              {t(s.key)}
            </AppText>
            <AppText variant="title" onPress={() => router.push(s.route)}>
              {s.value}
            </AppText>
          </Card>
        ))}
      </View>

      <Section title={t('today')} action={<Button kind="plain" label={t('all')} onPress={() => router.push('/tasks')} />}>
        {home.overdue ? <AppText tone="coral">{t('overdue', { count: home.overdue })}</AppText> : null}
        {home.tasks.length === 0 ? (
          <Empty icon={CalendarCheck} message={t('noTasks')} actionLabel={t('addTask')} onAction={() => router.push({ pathname: '/tasks', params: { create: '1' } })} />
        ) : (
          home.tasks.slice(0, 5).map((task) => (
            <ListItem
              key={task.id}
              title={task.title}
              subtitle={task.startTime ?? task.dueTime ?? undefined}
              leading={<CheckCircle label={task.title} checked={task.completed} onPress={() => home.toggle(task.id, !task.completed)} testID={`home-task-${task.title}`} />}
              onPress={() => router.push({ pathname: '/tasks', params: { edit: task.id } })}
            />
          ))
        )}
      </Section>

      <Section title={t('upcoming')}>
        {home.upcoming.length === 0 ? <AppText tone="muted">{t('noUpcoming')}</AppText> : null}
        {home.upcoming.map((n) => (
          <ListItem key={n.key} title={n.title} subtitle={`${formatDate(n.key.split(':')[2] ?? home.today, i18n.language, { weekday: 'short' })} ${toLocalTime(new Date(n.fireAt))}`} />
        ))}
      </Section>

      {home.limits.length ? (
        <Section title={t('limits')}>
          <Card>
            {home.limits.map((limit) => (
              <View key={limit.id} style={{ gap: space.xs }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <AppText variant="heading">{limit.name}</AppText>
                  <AppText variant="caption" tone="muted">
                    {t('left', { time: time(limit.remaining), total: time(limit.allowance) })}
                  </AppText>
                </Row>
                <Progress value={limit.allowance ? limit.used / limit.allowance : 1} tone={limit.remaining ? 'primary' : 'coral'} />
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      {home.topApps.length ? (
        <Section title={t('topApps')}>
          {home.topApps.map((app) => (
            <ListItem key={app.key} title={app.name} trailing={<AppText tone="muted">{time(app.minutes)}</AppText>} />
          ))}
        </Section>
      ) : null}

      {home.week.length ? (
        <Section title={t('week')} action={<Button kind="plain" label={t('all')} onPress={() => router.push('/statistics')} testID="home-statistics" />}>
          <Card>
            <Bars data={home.week.map((d) => ({ key: d.date, label: formatDate(d.date, i18n.language, { weekday: 'narrow' }), value: d.score ?? 0 }))} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
