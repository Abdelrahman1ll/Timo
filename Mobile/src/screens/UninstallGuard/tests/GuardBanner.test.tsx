import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { GuardBanner } from '../GuardBanner';

describe('GuardBanner', () => {
  it('stays hidden where the phone cannot protect the app', async () => {
    await renderWithApp(<GuardBanner />);
    expect(screen.queryByTestId('guard-banner')).toBeNull();
  });
});
