/** What a parent reads about a child's phone: one short sentence, no dates or technical names. */
const TEXTS = {
  ar: {
    offline: { title: '{name} غير متصل بالإنترنت', body: 'ربما أغلق الإنترنت أو أن الهاتف مطفأ.' },
    online: { title: '{name} رجع متصلًا بالإنترنت', body: 'هاتف {name} متصل الآن.' },
    unreachable: { title: 'لا يمكن الوصول إلى هاتف {name}', body: 'لم يتصل تيمو منذ أكثر من ساعة. تأكد أن الإنترنت يعمل على هاتفه.' },
    protection: { title: 'الحماية توقفت على هاتف {name}', body: 'افتح تيمو على هاتفه وأعد تفعيل الأذونات.' },
  },
  en: {
    offline: { title: '{name} went offline', body: 'The internet may be off, or the phone is switched off.' },
    online: { title: '{name} is back online', body: '{name}’s phone is connected again.' },
    unreachable: { title: 'Can’t reach {name}’s phone', body: 'Timo hasn’t connected for over an hour. Check that the phone has internet.' },
    protection: { title: 'Protection stopped on {name}’s phone', body: 'Open Timo on that phone and allow the permissions again.' },
  },
};

export function deviceMessage(kind: keyof typeof TEXTS.en, language: string, name: string) {
  const { title, body } = (language === 'ar' ? TEXTS.ar : TEXTS.en)[kind];
  return { title: title.replaceAll('{name}', name), body: body.replaceAll('{name}', name) };
}
