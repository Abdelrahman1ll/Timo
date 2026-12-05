import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ChildReportScreen } from '../design/ChildReportScreen';
import en from '../locales/en';

describe('ChildReportScreen', () => {
  it('shows no figures before the server answers', async () => {
    await renderWithApp(<ChildReportScreen />);
    expect(screen.getByText(en.title)).toBeTruthy();
    expect(screen.queryByTestId('report-total')).toBeNull();
  });
});
