import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ViolationList } from '../ViolationList';
import en from '../locales/en';

describe('ViolationList', () => {
  it('tells a passed limit from use of a blocked app, and says how it checks', async () => {
    const base = { date: '2026-12-04', appName: 'Video', usedMinutes: 70 };
    await renderWithApp(
      <ViolationList violations={[{ ...base, appIdentifier: 'a', blocked: false, allowanceMinutes: 60 }, { ...base, appIdentifier: 'b', blocked: true, allowanceMinutes: 0 }]} />,
    );
    expect(screen.getByText(/of .* allowed/)).toBeTruthy();
    expect(screen.getByText(/while blocked/)).toBeTruthy();
    expect(screen.getByText(en.checked)).toBeTruthy();
  });
});
