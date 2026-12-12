import { wellbeing } from '../../../modules/timo-wellbeing';
import { api } from '../api/api';
import { checkInForMessages } from '../services/sync';
import { store } from '../store/store';

jest.mock('../../../modules/timo-wellbeing', () => ({
  wellbeing: { isAvailable: true, heartbeatDevice: jest.fn(), setHeartbeat: jest.fn() },
  buildRules: jest.fn(),
}));

describe('checking in for messages push cannot deliver', () => {
  const issue = jest.spyOn(store, 'dispatch');

  beforeEach(() => {
    jest.clearAllMocks();
    issue.mockReturnValue({ unwrap: async () => ({ token: 'heartbeat-token' }) } as never);
  });

  it('hands the phone its own token once, whoever is signed in', async () => {
    jest.mocked(wellbeing.heartbeatDevice).mockResolvedValue('');
    await checkInForMessages('d1');
    expect(wellbeing.setHeartbeat).toHaveBeenCalledWith(expect.stringMatching(/\/devices\/heartbeat$/), 'd1', 'heartbeat-token');
    expect(api.endpoints.heartbeatToken).toBeDefined();
  });

  it('leaves a phone that already checks in alone', async () => {
    jest.mocked(wellbeing.heartbeatDevice).mockResolvedValue('d1');
    await checkInForMessages('d1');
    expect(wellbeing.setHeartbeat).not.toHaveBeenCalled();
  });
});
