import { Image } from 'expo-image';
import { Layers, Smartphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { space } from '../../../shared/theme/tokens';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button, Chip, Input } from '../../../shared/ui/controls';
import { Empty, Notice, Sheet } from '../../../shared/ui/feedback';
import { ListItem, Screen, Section } from '../../../shared/ui/layout';
import { useApps, type Target } from '../logic/useApps';
import { TargetEditor } from '../TargetEditor';

const MAX_LISTED = 60;

export function AppsScreen() {
  const { t } = useTranslation('apps');
  const { colors } = useTheme();
  const model = useApps();
  const summary = (target: Target) => {
    const limit = model.limitFor(target);
    if (!limit) return t('noLimit');
    return limit.dailyMinutes !== null ? t('summary', { minutes: limit.dailyMinutes }) : t('scheduled');
  };
  const icon = (identifier: string) =>
    model.icons[identifier] ? (
      <Image source={{ uri: `data:image/png;base64,${model.icons[identifier]}` }} style={{ width: 36, height: 36 }} />
    ) : (
      <Smartphone size={28} color={colors.muted} />
    );

  return (
    <Screen testID="apps-screen" title={t('title')} back>
      <Section title={t('controlled')}>
        {model.controlled.length === 0 ? <AppText tone="muted">{t('none')}</AppText> : null}
        {model.controlled.map((app) => {
          const target: Target = { kind: 'app', app, isNew: false };
          return <ListItem key={app.id} testID={`app-${app.displayName}`} leading={icon(app.appIdentifier)} title={app.displayName} subtitle={summary(target)} onPress={() => model.open(target)} />;
        })}
      </Section>

      <Section title={t('groups')} action={<Button kind="plain" label={t('newGroup')} onPress={() => model.newGroup()} testID="new-group" />}>
        {model.groups.map((group) => {
          const target: Target = { kind: 'group', group, isNew: false };
          const count = model.controlled.filter((a) => a.groupId === group.id).length;
          return <ListItem key={group.id} leading={<Layers size={28} color={group.color} />} title={group.name} subtitle={`${t('count', { count })}, ${summary(target)}`} onPress={() => model.open(target)} />;
        })}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {(['social', 'games', 'entertainment'] as const)
            .map((key) => t(`suggestions.${key}`))
            .filter((name) => !model.groups.some((g) => g.name === name))
            .map((name) => (
              <Chip key={name} label={`+ ${name}`} onPress={() => model.newGroup(name)} />
            ))}
        </View>
      </Section>

      {model.platform === 'IOS' ? (
        <Section title={t('pickIos')}>
          <AppText tone="muted">{t('pickIosHint')}</AppText>
          <Button label={t('pickIos')} onPress={() => void model.pickIos()} testID="pick-ios" />
        </Section>
      ) : (
        <Section title={t('installed')}>
          {!model.canList ? (
            <Notice message={t('unavailable')} testID="apps-unavailable" />
          ) : !model.hasAccess ? (
            <Empty icon={Smartphone} message={t('needAccess')} />
          ) : (
            <>
              <Input label={t('search')} value={model.search} onChangeText={model.setSearch} testID="app-search" />
              {model.installed.slice(0, MAX_LISTED).map((a) => (
                <ListItem key={a.packageName} leading={icon(a.packageName)} title={a.label} onPress={() => model.openInstalled(a.packageName, a.label, a.category)} />
              ))}
            </>
          )}
        </Section>
      )}

      <Sheet
        visible={!!model.target}
        onClose={model.close}
        title={model.target?.kind === 'group' ? model.target.group.name || t('newGroup') : (model.target?.app.displayName ?? '')}
      >
        {model.target ? (
          <TargetEditor
            key={model.target.kind === 'app' ? model.target.app.id : model.target.group.id}
            target={model.target}
            limit={model.limitFor(model.target)}
            apps={model.controlled}
            groups={model.groups}
            onSave={model.save}
            onRemove={model.remove}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
