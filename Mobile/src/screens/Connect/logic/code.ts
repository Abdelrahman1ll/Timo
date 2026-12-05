const CODE = /^[A-Z0-9]{8}$/;

/** Accepts a code the way people type it; null when it cannot be one. */
export function typedCode(input: string): string | null {
  const code = input.replace(/[\s-]/g, '').toUpperCase();
  return CODE.test(code) ? code : null;
}

/** The code inside a scanned QR code; null for anything Timo did not make. */
export function scannedCode(data: string): string | null {
  const match = /^timo-pair:(.+)$/.exec(data);
  return match ? typedCode(match[1]) : null;
}
