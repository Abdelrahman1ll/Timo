import { scannedCode, typedCode } from '../logic/code';

describe('pairing code input', () => {
  it('tidies a typed code', () => {
    expect(typedCode(' abcd-2345 ')).toBe('ABCD2345');
    expect(typedCode('abc')).toBeNull();
  });

  it('accepts only QR codes made by Timo', () => {
    expect(scannedCode('timo-pair:ABCD2345')).toBe('ABCD2345');
    expect(scannedCode('https://example.com/ABCD2345')).toBeNull();
    expect(scannedCode('ABCD2345')).toBeNull();
  });
});
