import { Redirect } from 'expo-router';
import { useAppSelector } from '../shared/store/hooks';

export default function Index() {
  const { status, onboarded, user } = useAppSelector((s) => s.session);
  if (status === 'signedIn') return <Redirect href={user?.role === 'ADMIN' ? '/admin' : '/home'} />;
  return <Redirect href={onboarded ? '/auth' : '/onboarding'} />;
}
