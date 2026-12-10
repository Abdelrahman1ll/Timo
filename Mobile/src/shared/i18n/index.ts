import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';
import adminAr from '../../screens/Admin/locales/ar';
import adminEn from '../../screens/Admin/locales/en';
import appsAr from '../../screens/Apps/locales/ar';
import appsEn from '../../screens/Apps/locales/en';
import aiConnectAr from '../../screens/AiConnect/locales/ar';
import aiConnectEn from '../../screens/AiConnect/locales/en';
import authAr from '../../screens/Auth/locales/ar';
import authEn from '../../screens/Auth/locales/en';
import calendarAr from '../../screens/Calendar/locales/ar';
import calendarEn from '../../screens/Calendar/locales/en';
import childControlAr from '../../screens/ChildControl/locales/ar';
import childControlEn from '../../screens/ChildControl/locales/en';
import childHomeAr from '../../screens/ChildHome/locales/ar';
import childHomeEn from '../../screens/ChildHome/locales/en';
import childReportAr from '../../screens/ChildReport/locales/ar';
import childReportEn from '../../screens/ChildReport/locales/en';
import childTasksAr from '../../screens/ChildTasks/locales/ar';
import childTasksEn from '../../screens/ChildTasks/locales/en';
import connectAr from '../../screens/Connect/locales/ar';
import connectEn from '../../screens/Connect/locales/en';
import dashboardAr from '../../screens/Dashboard/locales/ar';
import dashboardEn from '../../screens/Dashboard/locales/en';
import familyAr from '../../screens/Family/locales/ar';
import familyEn from '../../screens/Family/locales/en';
import focusAr from '../../screens/Focus/locales/ar';
import focusEn from '../../screens/Focus/locales/en';
import forgotPasswordAr from '../../screens/ForgotPassword/locales/ar';
import forgotPasswordEn from '../../screens/ForgotPassword/locales/en';
import habitsAr from '../../screens/Habits/locales/ar';
import habitsEn from '../../screens/Habits/locales/en';
import homeAr from '../../screens/Home/locales/ar';
import homeEn from '../../screens/Home/locales/en';
import liveShareAr from '../../screens/LiveShare/locales/ar';
import liveShareEn from '../../screens/LiveShare/locales/en';
import liveViewAr from '../../screens/LiveView/locales/ar';
import liveViewEn from '../../screens/LiveView/locales/en';
import notificationsAr from '../../screens/Notifications/locales/ar';
import notificationsEn from '../../screens/Notifications/locales/en';
import onboardingAr from '../../screens/Onboarding/locales/ar';
import onboardingEn from '../../screens/Onboarding/locales/en';
import phoneLockAr from '../../screens/PhoneLock/locales/ar';
import phoneLockEn from '../../screens/PhoneLock/locales/en';
import profileAr from '../../screens/Profile/locales/ar';
import profileEn from '../../screens/Profile/locales/en';
import routineAr from '../../screens/Routine/locales/ar';
import routineEn from '../../screens/Routine/locales/en';
import screenTimeAr from '../../screens/ScreenTime/locales/ar';
import screenTimeEn from '../../screens/ScreenTime/locales/en';
import settingsAr from '../../screens/Settings/locales/ar';
import settingsEn from '../../screens/Settings/locales/en';
import statisticsAr from '../../screens/Statistics/locales/ar';
import statisticsEn from '../../screens/Statistics/locales/en';
import tasksAr from '../../screens/Tasks/locales/ar';
import tasksEn from '../../screens/Tasks/locales/en';
import uninstallGuardAr from '../../screens/UninstallGuard/locales/ar';
import uninstallGuardEn from '../../screens/UninstallGuard/locales/en';
import { localStore } from '../services/secureStorage';
import { ar, en } from './common';

export type Language = 'en' | 'ar';

export const resources = {
  en: {
    common: en, admin: adminEn, aiConnect: aiConnectEn, liveShare: liveShareEn, liveView: liveViewEn, childControl: childControlEn, childHome: childHomeEn, childTasks: childTasksEn, childReport: childReportEn, dashboard: dashboardEn, connect: connectEn, family: familyEn, apps: appsEn, auth: authEn, calendar: calendarEn, focus: focusEn, forgotPassword: forgotPasswordEn, uninstallGuard: uninstallGuardEn, phoneLock: phoneLockEn, habits: habitsEn, home: homeEn,
    notifications: notificationsEn, onboarding: onboardingEn, profile: profileEn, routine: routineEn,
    screenTime: screenTimeEn, settings: settingsEn, statistics: statisticsEn, tasks: tasksEn,
  },
  ar: {
    common: ar, admin: adminAr, aiConnect: aiConnectAr, liveShare: liveShareAr, liveView: liveViewAr, childControl: childControlAr, childHome: childHomeAr, childTasks: childTasksAr, childReport: childReportAr, dashboard: dashboardAr, connect: connectAr, family: familyAr, apps: appsAr, auth: authAr, calendar: calendarAr, focus: focusAr, forgotPassword: forgotPasswordAr, uninstallGuard: uninstallGuardAr, phoneLock: phoneLockAr, habits: habitsAr, home: homeAr,
    notifications: notificationsAr, onboarding: onboardingAr, profile: profileAr, routine: routineAr,
    screenTime: screenTimeAr, settings: settingsAr, statistics: statisticsAr, tasks: tasksAr,
  },
};

const deviceLanguage = (): Language => (getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en');

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en',
  defaultNS: 'common',
  interpolation: { escapeValue: false },
});

/** Switches language and direction. Changing direction needs the app to reload once. */
export async function applyLanguage(language: Language, canReload: boolean) {
  if (i18n.language !== language) await i18n.changeLanguage(language);
  await localStore.write('language', language);
  const rtl = language === 'ar';
  if (Platform.OS === 'web') return;
  if (I18nManager.isRTL === rtl) return localStore.remove('directionReload');
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  // Never reload twice for the same direction, whatever the platform does with the request.
  if (!canReload || (await localStore.read('directionReload')) === language) return;
  await localStore.write('directionReload', language);
  setTimeout(() => void reloadAppAsync(), 300);
}

export async function restoreLanguage() {
  const saved = await localStore.read<Language>('language');
  await applyLanguage(saved ?? deviceLanguage(), true);
}

export default i18n;
