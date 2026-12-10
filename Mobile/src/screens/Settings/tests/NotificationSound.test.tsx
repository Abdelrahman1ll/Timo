import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { notificationSound } from '../../../shared/notifications/scheduler';
import { renderWithApp } from '../../../shared/testing/app';
import en from '../locales/en';
import { NotificationSound } from '../NotificationSound';

afterEach(() => jest.restoreAllMocks());

describe('NotificationSound', () => {
  it('starts on the voice, and changes only once the picked sound is saved', async () => {
    await renderWithApp(<NotificationSound />);
    await waitFor(() => expect(screen.getByTestId('sound-voice').props.accessibilityState.selected).toBe(true));
    await fireEvent.press(screen.getByTestId('sound-default'));
    expect(await notificationSound()).toBe('voice');
    await fireEvent.press(screen.getByTestId('sound-save'));
    await waitFor(async () => expect(await notificationSound()).toBe('default'));
  });

  it('says when the phone has no voice, and offers the settings', async () => {
    jest.spyOn(wellbeing, 'speak').mockResolvedValue('noVoice');
    jest.replaceProperty(wellbeing, 'canSpeak', true);
    const open = jest.spyOn(wellbeing, 'openVoiceSettings');
    await renderWithApp(<NotificationSound />);
    await fireEvent.press(screen.getByTestId('sound-voice'));
    await waitFor(() => expect(screen.getByText(en.voiceMissing)).toBeTruthy());
    await fireEvent.press(screen.getByTestId('voice-settings'));
    expect(open).toHaveBeenCalled();
  });
});
