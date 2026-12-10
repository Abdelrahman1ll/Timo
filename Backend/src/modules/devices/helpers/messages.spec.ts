import { deviceMessage } from './messages';

describe('deviceMessage', () => {
  it('speaks the parent’s language and names the child', () => {
    expect(deviceMessage('offline', 'ar', 'عمر').title).toBe('عمر غير متصل بالإنترنت');
    expect(deviceMessage('online', 'en', 'Omar').body).toBe('Omar’s phone is connected again.');
  });
});
