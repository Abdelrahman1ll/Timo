import { approvalMessage, deviceMessage } from './messages';

describe('deviceMessage', () => {
  it('speaks the parent’s language and names the child', () => {
    expect(deviceMessage('offline', 'ar', 'عمر').title).toBe('عمر غير متصل بالإنترنت');
    expect(deviceMessage('online', 'en', 'Omar').body).toBe('Omar’s phone is connected again.');
  });
});

describe('approvalMessage', () => {
  it('names what the child tried and how it went', () => {
    expect(approvalMessage('asked', 'UNINSTALL', 'ar', 'عمر').title).toBe('عمر حاول حذف تيمو من هاتفه');
    expect(approvalMessage('wrong', 'SIGN_OUT', 'en', 'Omar').body).toContain('sign out of their account');
    expect(approvalMessage('approved', 'DELETE_ACCOUNT', 'ar', 'عمر').body).toBe('سُمح له بـحذف حسابه بعد إدخال كلمة مرورك.');
  });

  it('falls back to English for other languages', () => {
    expect(approvalMessage('asked', 'PERMISSIONS', 'fr', 'Omar').title).toBe('Omar tried to switch off the protection permissions');
  });
});
