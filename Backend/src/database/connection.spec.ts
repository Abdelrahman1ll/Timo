import { driverOptions, recogniseJsonDefaults } from './connection';

describe('driverOptions', () => {
  it('fetches the server key only from this computer, and uses TLS when asked', () => {
    expect(driverOptions({ DB_HOST: 'localhost', DB_SSL: false })).toEqual({ allowPublicKeyRetrieval: true });
    expect(driverOptions({ DB_HOST: 'db.example.com', DB_SSL: false })).toEqual({ allowPublicKeyRetrieval: false });
    expect(driverOptions({ DB_HOST: 'db.example.com', DB_SSL: true })).toEqual({ ssl: {} });
  });
});

describe('recogniseJsonDefaults', () => {
  it('matches a JSON default as MySQL reports it, and still sees a real change', () => {
    const driver = { compareDefaultValues: (a?: string, b?: string) => a === b };
    recogniseJsonDefaults({ driver } as never);
    expect(driver.compareDefaultValues('(json_array(1,2))', "'json_array(1,2)'")).toBe(true);
    expect(driver.compareDefaultValues('(json_array(1))', "'json_array(1,2)'")).toBe(false);
    expect(driver.compareDefaultValues("'en'", "'en'")).toBe(true);
  });
});
