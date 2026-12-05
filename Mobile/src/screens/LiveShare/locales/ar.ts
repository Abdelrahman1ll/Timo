import type en from './en';

const ar: typeof en = {
  starting: 'جارٍ البدء…',
  kinds: { SCREEN: 'شاشتك', CAMERA: 'الكاميرا', MICROPHONE: 'الميكروفون' },
  noticeTitle: '{{name}} يشاهد الآن',
  noticeBody: 'تتم مشاركة {{what}}. لا يتم تسجيل أي شيء.',
  banner: '{{name}} يشاهد {{what}}',
  stop: 'إيقاف المشاركة',
  problems: {
    notifications: 'اسمح بإشعارات تيمو أولًا، لترى دائمًا متى تكون المشاركة مفعّلة.',
    permission: 'لم تتم مشاركة أي شيء لأن إذن أندرويد لم يُمنح.',
    failed: 'فشل الاتصال المباشر وتوقفت المشاركة.',
  },
};

export default ar;
