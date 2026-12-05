import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ChildControlScreen } from '../design/ChildControlScreen';
import en from '../locales/en';

describe('ChildControlScreen', () => {
  it('invents nothing before the server answers', async () => {
    await renderWithApp(<ChildControlScreen />);
    expect(screen.getByText(en.title)).toBeTruthy();
    expect(screen.queryByTestId('child-total')).toBeNull();
  });
});
