import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { StatisticsScreen } from '../design/StatisticsScreen';

describe('StatisticsScreen', () => {
  it('explains that reports need a connection', async () => {
    await renderWithApp(<StatisticsScreen />);
    expect(await screen.findByTestId('statistics-offline')).toBeTruthy();
  });
});
