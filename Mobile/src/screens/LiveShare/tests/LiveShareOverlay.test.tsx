import { fireEvent, screen } from '@testing-library/react-native';
import * as childShare from '../../../shared/live/childShare';
import type { LiveSession } from '../../../shared/api/types';
import { renderWithApp } from '../../../shared/testing/app';
import { LiveShareOverlay } from '../design/LiveShareOverlay';

describe('LiveShareOverlay', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows nothing while nobody asks', async () => {
    await renderWithApp(<LiveShareOverlay />);
    expect(screen.queryByTestId('live-banner')).toBeNull();
    expect(screen.queryByTestId('live-ask')).toBeNull();
  });

  it('requires an explicit allow or decline action for a request', async () => {
    const session: LiveSession = {
      id: 'session-1',
      kind: 'CAMERA',
      facing: 'front',
      status: 'REQUESTED',
      reason: null,
      childId: 'child-1',
      childName: 'Omar',
      parentName: 'Mona',
    };
    jest.spyOn(childShare, 'useChildShare').mockReturnValue({ phase: 'requested', session, problem: null });
    const allow = jest.spyOn(childShare, 'allowSharing').mockResolvedValue();
    const decline = jest.spyOn(childShare, 'declineSharing').mockResolvedValue();

    await renderWithApp(<LiveShareOverlay />);

    expect(screen.getByTestId('live-ask')).toBeTruthy();
    expect(screen.getByText(/Nothing starts unless you allow it/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('live-allow'));
    await fireEvent.press(screen.getByTestId('live-decline'));
    expect(allow).toHaveBeenCalledTimes(1);
    expect(decline).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('live-banner')).toBeNull();
  });
});
