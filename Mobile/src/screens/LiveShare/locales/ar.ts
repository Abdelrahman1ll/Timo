import type en from './en';

const ar: typeof en = {
  starting: 'جارٍ البدء…',
  kinds: { SCREEN: 'شاشتك (فيديو فقط)', CAMERA: 'الكاميرا والميكروفون', MICROPHONE: 'الميكروفون' },
  requestTitle: '{{name}} يطلب بدء مشاهدة مباشرة',
  requestBody: 'يريد مشاهدة {{what}}. {{details}} لن تبدأ المشاركة إلا بعد موافقتك، ويمكنك إيقافها في أي وقت.',
  requestDetails: {
    SCREEN: 'تتم مشاركة الشاشة كفيديو فقط.',
    CAMERA: 'قد يتحدث الوالد أيضًا عبر ميكروفونه.',
    MICROPHONE: 'تتم مشاركة ميكروفونك فقط.',
  },
  allow: 'موافقة',
  decline: 'رفض',
  noticeTitle: 'مشاهدة مباشرة مع {{name}}',
  noticeBody: 'تتم مشاركة {{what}}. لا يتم تسجيل أي شيء.',
  banner: 'تتم مشاركة {{what}} مع {{name}}',
  stop: 'إيقاف المشاركة',
  problems: {
    notifications: 'اسمح بإشعارات تيمو أولًا، لترى دائمًا متى تكون المشاركة مفعّلة.',
    permission: 'لم تتم مشاركة أي شيء لأن إذن أندرويد لم يُمنح.',
    failed: 'فشل الاتصال المباشر وتوقفت المشاركة.',
  },
};

export default ar;
