import type en from './en';

const ar: typeof en = {
  welcome: 'أهلًا بعودتك',
  create: 'أنشئ حسابك',
  subtitle: 'خططك وحدودك على كل أجهزتك.',
  signIn: 'تسجيل الدخول',
  signUp: 'إنشاء حساب',
  role: 'هذا الحساب لـ',
  parent: 'لنفسي أو كولي أمر',
  child: 'طفل',
  name: 'الاسم',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  confirmPassword: 'تأكيد كلمة المرور',
  forgot: 'نسيت كلمة المرور؟',
  errors: {
    name: 'اكتب اسمك.',
    email: 'اكتب بريدًا إلكترونيًا صحيحًا.',
    password: 'استخدم 8 أحرف على الأقل.',
    confirmPassword: 'كلمتا المرور غير متطابقتين.',
    network: 'تعذّر الوصول إلى الخادم. تأكد من الاتصال وحاول مرة أخرى.',
    notConfigured: 'لم يتم ضبط عنوان الخادم. تأكد من إعداد EXPO_PUBLIC_API_URL وحاول مرة أخرى.',
    linkedPhone: 'هذا الهاتف مربوط بحساب طفل، ولا يمكن فتح حساب آخر عليه. تم إبلاغ ولي الأمر.',
    generic: 'لم تنجح العملية. حاول مرة أخرى.',
  },
};

export default ar;
