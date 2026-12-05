import { Redirect } from 'expo-router';
import { useAppSelector } from '../shared/store/hooks';

export default function Index() {
  const { status, onboarded } = useAppSelector((s) => s.session);
  if (status === 'signedIn') return <Redirect href="/home" />;
  return <Redirect href={onboarded ? '/auth' : '/onboarding'} />;
}
