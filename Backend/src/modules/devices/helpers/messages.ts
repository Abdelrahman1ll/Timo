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
    deviceRemoved: { title: '{name} أزال هاتفه من حسابه', body: 'لم يعد هذا الهاتف مرتبطًا بحساب {name}.' },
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
    deviceRemoved: { title: '{name} removed their phone from the account', body: 'That phone is no longer linked to {name}’s account.' },
  },
};

export function deviceMessage(kind: keyof typeof TEXTS.en, language: string, name: string) {
  const { title, body } = (language === 'ar' ? TEXTS.ar : TEXTS.en)[kind];
  return { title: title.replaceAll('{name}', name), body: body.replaceAll('{name}', name) };
}
