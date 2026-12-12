import type { LiveKind } from './live-session';

const WHAT = {
  en: { SCREEN: 'see and control your screen', CAMERA: 'see through your camera', MICROPHONE: 'listen through your microphone' },
  ar: { SCREEN: 'رؤية شاشتك والتحكم فيها', CAMERA: 'الرؤية من الكاميرا', MICROPHONE: 'الاستماع من الميكروفون' },
};

/** `body` is the notification; `ask`, `allow` and `decline` fill the window shown over other apps. */
export function requestText(language: string, parentName: string, kind: LiveKind) {
  if (language === 'ar') {
    const asks = `${parentName} يطلب ${WHAT.ar[kind]}.`;
    return {
      title: 'طلب مشاهدة مباشرة',
      body: `${asks} افتح تيمو للرد.`,
      ask: `${asks} لن يبدأ شيء إلا بموافقتك.`,
      allow: 'موافق',
      decline: 'رفض',
    };
  }
  const asks = `${parentName} asks to ${WHAT.en[kind]}.`;
  return {
    title: 'Live viewing request',
    body: `${asks} Open Timo to answer.`,
    ask: `${asks} Nothing starts unless you allow it.`,
    allow: 'Allow',
    decline: 'Decline',
  };
}
