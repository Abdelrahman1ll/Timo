import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AiConnectScreen } from '../design/AiConnectScreen';

describe('AiConnectScreen', () => {
  it('renders the AI connection screen and permission summaries', async () => {
    await renderWithApp(<AiConnectScreen />);
    expect(screen.getByTestId('ai-connect-screen')).toBeTruthy();
    expect(screen.getByTestId('mcp-url')).toBeTruthy();
  });
});
