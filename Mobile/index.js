// Entry point. Background tasks must be defined before the router: when a push or the
// system wakes a closed app, no screen is rendered and route files may never load.
import './src/shared/notifications/push';
import './src/shared/services/background';
import 'expo-router/entry';
