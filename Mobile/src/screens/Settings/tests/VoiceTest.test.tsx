import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderWithApp } from '../../../shared/testing/app';
import en from '../locales/en';
import { VoiceTest } from '../VoiceTest';

afterEach(() => jest.restoreAllMocks());

describe('VoiceTest', () => {
  it('says when the phone has no voice, and offers the settings', async () => {
    jest.spyOn(wellbeing, 'speak').mockResolvedValue('noVoice');
    const open = jest.spyOn(wellbeing, 'openVoiceSettings');
    await renderWithApp(<VoiceTest />);
    await fireEvent.press(screen.getByTestId('voice-test'));
    await waitFor(() => expect(screen.getByText(en.voiceMissing)).toBeTruthy());
    await fireEvent.press(screen.getByTestId('voice-settings'));
    expect(open).toHaveBeenCalled();
  });
});
