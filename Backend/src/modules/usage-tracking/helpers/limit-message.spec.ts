import { limitMessage } from './limit-message';

describe('limitMessage', () => {
  it('speaks the parent’s language', () => {
    expect(limitMessage('ar', 'عمر').title).toBe('انتهى وقت الهاتف عند عمر');
    expect(limitMessage('en', 'Omar').title).toBe('Omar is out of phone time');
  });
});
