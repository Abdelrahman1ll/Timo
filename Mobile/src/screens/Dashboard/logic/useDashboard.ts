import { router } from 'expo-router';
import { api } from '../../../shared/api/api';

export type ChildPage = '/child-control' | '/child-tasks' | '/child-report';

export function useDashboard() {
  // The children's phones report as they sync; look again while the page stays open.
  const query = api.useParentDashboardQuery(undefined, { pollingInterval: 30_000 });
  return {
    children: query.data?.children,
    offline: query.isError,
    loading: query.isLoading,
    open: (pathname: ChildPage, id: string) => router.push({ pathname, params: { id } }),
    openFamily: () => router.push('/family'),
  };
}
