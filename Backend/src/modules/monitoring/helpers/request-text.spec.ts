import { requestText } from './request-text';

describe('requestText', () => {
  it('says who asks for what, in the child\u2019s language', () => {
    expect(requestText('en', 'Mona', 'SCREEN').body).toBe('Mona asks to see and control your screen. Open Timo to answer.');
    expect(requestText('ar', 'منى', 'MICROPHONE').body).toContain('الميكروفون');
    expect(requestText('ar', 'منى', 'CAMERA')).toMatchObject({ allow: 'موافق', decline: 'رفض' });
  });
});
