import { requestMessage } from './messages';

describe('requestMessage', () => {
  it('follows the parent language and names the child', () => {
    expect(requestMessage('ar', 'Sam').title).toBe('طلب اتصال جديد');
    expect(requestMessage('en', 'Sam').body).toContain('Sam');
    expect(requestMessage(undefined, 'Sam').title).toBe('New connection request');
  });
});
