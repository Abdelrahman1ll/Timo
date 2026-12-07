import { AiConnectScreen } from '../../screens/AiConnect/design/AiConnectScreen';
import { Redirect } from 'expo-router';
import { useAppSelector } from '../../shared/store/hooks';

export default function AiConnectRoute() {
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  return child ? <Redirect href="/home" /> : <AiConnectScreen />;
}
