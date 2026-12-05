import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ChildTasksScreen } from '../design/ChildTasksScreen';
import en from '../locales/en';

describe('ChildTasksScreen', () => {
  it('invents nothing before the server answers', async () => {
    await renderWithApp(<ChildTasksScreen />);
    expect(screen.getByText(en.title)).toBeTruthy();
    expect(screen.queryByTestId('child-percent')).toBeNull();
  });
});
