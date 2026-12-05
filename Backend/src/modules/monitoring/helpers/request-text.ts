import type { LiveKind } from './live-session';

const WHAT = {
  en: { SCREEN: 'see your screen', CAMERA: 'see through your camera', MICROPHONE: 'listen through your microphone' },
  ar: { SCREEN: 'رؤية شاشتك', CAMERA: 'الرؤية من الكاميرا', MICROPHONE: 'الاستماع من الميكروفون' },
};

export function requestText(language: string, parentName: string, kind: LiveKind) {
  return language === 'ar'
    ? { title: 'طلب مشاهدة مباشرة', body: `${parentName} يطلب ${WHAT.ar[kind]}. افتح تيمو للرد.` }
    : { title: 'Live viewing request', body: `${parentName} asks to ${WHAT.en[kind]}. Open Timo to answer.` };
}
