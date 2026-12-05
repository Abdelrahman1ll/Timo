import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AccountSection } from '../AccountSection';
import en from '../locales/en';
import { useProfile } from '../logic/useProfile';

function Harness() {
  return <AccountSection model={useProfile()} />;
}

describe('AccountSection', () => {
  it('asks for confirmation before deleting the account', async () => {
    await renderWithApp(<Harness />);
    expect(screen.queryByText(en.deleteWarning)).toBeNull();
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(screen.getByText(en.deleteWarning)).toBeTruthy();
  });
});
