import { Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import { useTheme } from '../../../shared/theme/useTheme';
import { Button } from '../../../shared/ui/controls';
import { Empty, Notice } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { ChildCard } from '../ChildCard';
import { useDashboard } from '../logic/useDashboard';

export function DashboardScreen() {
  const { t } = useTranslation('dashboard');
  const { colors } = useTheme();
  const model = useDashboard();
  return (
    <Screen testID="dashboard-screen" back title={t('title')} subtitle={t('subtitle')}>
      {model.offline ? <Notice testID="dashboard-offline" message={t('offline')} /> : null}
      <Button testID="dashboard-family" kind="secondary" label={t('family')} onPress={model.openFamily} />
      {model.loading ? <ActivityIndicator color={colors.primary} /> : null}
      {model.children?.map((child) => (
        <ChildCard key={child.id} child={child} onOpen={(page) => model.open(page, child.id)} />
      ))}
      {model.children && !model.children.length ? <Empty icon={Users} message={t('empty')} actionLabel={t('connect')} onAction={model.openFamily} /> : null}
    </Screen>
  );
}
