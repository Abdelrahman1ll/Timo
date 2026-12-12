/** What a parent reads about a child's phone: one short sentence, no dates or technical names. */
const TEXTS = {
  ar: {
    offline: { title: '{name} غير متصل بالإنترنت', body: 'ربما أغلق الإنترنت أو الهاتف مطفأ أو مسح تيمو.' },
    appRemoved: { title: 'تيمو اتمسح من هاتف {name}', body: 'التطبيق لم يعد موجودًا على هاتف {name}.' },
    online: { title: '{name} رجع متصلًا بالإنترنت', body: 'هاتف {name} متصل الآن.' },
    unreachable: { title: 'لا يمكن الوصول إلى هاتف {name}', body: 'لم يتصل تيمو منذ أكثر من ساعة. تأكد أن الإنترنت يعمل على هاتفه.' },
    protection: { title: 'الحماية توقفت على هاتف {name}', body: 'افتح تيمو على هاتفه وأعد تفعيل الأذونات.' },
    loggedOut: { title: '{name} سجّل الخروج من تيمو', body: 'خرج من حسابه المربوط بك على هاتفه.' },
    sessionExpired: { title: 'انتهت جلسة {name} وخرج من حسابه', body: 'انتهت مدة الدخول على هاتفه. لن يعمل تيمو عنده حتى يسجّل الدخول من جديد.' },
    signedIn: { title: '{name} سجّل الدخول إلى تيمو', body: 'دخل إلى حسابه المربوط بك على هاتفه.' },
    otherAccount: { title: '{name} حاول فتح حساب آخر على هاتفه', body: 'تم منعه، وحسابه المربوط بك ليس مفتوحًا الآن على هذا الهاتف.' },
  },
  en: {
    offline: { title: '{name} went offline', body: 'The internet may be off, the phone switched off, or Timo removed.' },
    appRemoved: { title: 'Timo was removed from {name}’s phone', body: 'The app is no longer on {name}’s phone.' },
    online: { title: '{name} is back online', body: '{name}’s phone is connected again.' },
    unreachable: { title: 'Can’t reach {name}’s phone', body: 'Timo hasn’t connected for over an hour. Check that the phone has internet.' },
    protection: { title: 'Protection stopped on {name}’s phone', body: 'Open Timo on that phone and allow the permissions again.' },
    loggedOut: { title: '{name} signed out of Timo', body: 'They left the account linked to you on their phone.' },
    sessionExpired: { title: '{name}’s session ended and they are signed out', body: 'Their sign-in on the phone expired. Timo will not work there until they sign in again.' },
    signedIn: { title: '{name} signed in to Timo', body: 'They opened the account linked to you on their phone.' },
    otherAccount: { title: '{name} tried to open another account on their phone', body: 'It was blocked. Their account linked to you is not open on that phone now.' },
  },
};

/** What a child can do only with their parent's password, because it lets them leave their limits. */
export const PROTECTED_ACTIONS = ['UNINSTALL', 'PERMISSIONS', 'PHONE_UNLOCK', 'SIGN_OUT', 'DELETE_ACCOUNT', 'REMOVE_DEVICE', 'END_SESSIONS'] as const;
export type ProtectedAction = (typeof PROTECTED_ACTIONS)[number];
/** What the phone itself saw the child try, before any password was typed. */
export const DEVICE_ATTEMPTS = ['UNINSTALL', 'PERMISSIONS'] as const;
/** What the parent's password typed on the child's phone can be for. */
export const PHONE_APPROVALS = ['UNINSTALL', 'PERMISSIONS', 'PHONE_UNLOCK'] as const;

const ACTIONS: Record<'ar' | 'en', Record<ProtectedAction, string>> = {
  ar: {
    UNINSTALL: 'حذف تيمو من هاتفه',
    PERMISSIONS: 'إيقاف أذونات الحماية',
    PHONE_UNLOCK: 'فتح هاتفه بعد انتهاء وقته',
    SIGN_OUT: 'تسجيل الخروج من حسابه',
    DELETE_ACCOUNT: 'حذف حسابه',
    REMOVE_DEVICE: 'إزالة هاتف من حسابه',
    END_SESSIONS: 'إنهاء جلسات حسابه',
  },
  en: {
    UNINSTALL: 'remove Timo from their phone',
    PERMISSIONS: 'switch off the protection permissions',
    PHONE_UNLOCK: 'unlock their phone after its time ran out',
    SIGN_OUT: 'sign out of their account',
    DELETE_ACCOUNT: 'delete their account',
    REMOVE_DEVICE: 'remove a phone from their account',
    END_SESSIONS: 'end their account’s sessions',
  },
};

/** asked: the child tried and was asked for the password. wrong: they typed a wrong one. approved: yours was typed. */
export type ApprovalOutcome = 'asked' | 'wrong' | 'approved';

const APPROVALS: Record<'ar' | 'en', Record<ApprovalOutcome, { title: string; body: string }>> = {
  ar: {
    asked: { title: '{name} حاول {action}', body: 'طلب منه تيمو كلمة مرور ولي الأمر، ولن يتم ذلك بدونها.' },
    wrong: { title: '{name} أدخل كلمة مرور خاطئة', body: 'حاول {action} بكلمة مرور ولي الأمر، وكانت خاطئة فتم منعه.' },
    approved: { title: 'تم استخدام كلمة مرورك على هاتف {name}', body: 'سُمح له بـ{action} بعد إدخال كلمة مرورك.' },
  },
  en: {
    asked: { title: '{name} tried to {action}', body: 'Timo asked for the parent password and will not allow it without it.' },
    wrong: { title: '{name} typed a wrong password', body: 'They tried to {action} with the parent password, and it was wrong, so it was blocked.' },
    approved: { title: 'Your password was used on {name}’s phone', body: 'They were allowed to {action} after your password was typed.' },
  },
};

export function approvalMessage(outcome: ApprovalOutcome, action: ProtectedAction, language: string, name: string) {
  const lang = language === 'ar' ? 'ar' : 'en';
  const fill = (text: string) => text.replaceAll('{action}', ACTIONS[lang][action]).replaceAll('{name}', name);
  const { title, body } = APPROVALS[lang][outcome];
  return { title: fill(title), body: fill(body) };
}

export function deviceMessage(kind: keyof typeof TEXTS.en, language: string, name: string) {
  const { title, body } = (language === 'ar' ? TEXTS.ar : TEXTS.en)[kind];
  return { title: title.replaceAll('{name}', name), body: body.replaceAll('{name}', name) };
}
