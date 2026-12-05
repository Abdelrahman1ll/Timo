import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp } from '../../../shared/testing/app';
import type { ChildHome } from '../logic/useChildHome';
import { TimeLeft } from '../TimeLeft';

const model = {
  today: '2026-12-05', rules: [], phoneBlocked: false, phoneTime: null, enforcement: 'ok', measured: false,
  usageByPackage: {}, phoneMs: 0, connection: undefined, schedule: [], overdue: [], work: { done: 0, count: 0, coming: [] },
  toggle: jest.fn(),
} as unknown as ChildHome;

describe('TimeLeft', () => {
  it('shows what is left of the phone\u2019s time', async () => {
    await renderWithApp(<TimeLeft model={{ ...model, phoneTime: { allowance: 120, used: 30, remaining: 90 } }} />);
    expect(screen.getByText('1h 30m')).toBeTruthy();
  });

  it('warns about missing permissions and leads to them', async () => {
    await renderWithApp(<TimeLeft model={{ ...model, enforcement: 'permissions', phoneBlocked: true }} />);
    expect(screen.getByTestId('child-permissions')).toBeTruthy();
    expect(screen.getByTestId('child-phone-blocked')).toBeTruthy();
    await fireEvent.press(screen.getByText('Fix'));
    expect(router.push).toHaveBeenCalledWith('/screen-time');
  });
});
