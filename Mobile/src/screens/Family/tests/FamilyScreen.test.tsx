import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { FamilyScreen } from '../design/FamilyScreen';
import en from '../locales/en';

describe('FamilyScreen', () => {
  it('offers to create a code and says when no child is connected', async () => {
    await renderWithApp(<FamilyScreen />);
    expect(screen.getByTestId('create-code')).toBeTruthy();
    expect(screen.getByText(en.noChildren)).toBeTruthy();
  });
});
