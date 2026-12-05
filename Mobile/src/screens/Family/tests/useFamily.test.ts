import { act } from '@testing-library/react-native';
import { renderLogic } from '../../../shared/testing/app';
import { useFamily } from '../logic/useFamily';

describe('useFamily', () => {
  it('asks twice before disconnecting a child', async () => {
    const { result } = await renderLogic(useFamily);
    await act(async () => result.current.remove('c1'));
    expect(result.current.removing).toBe('c1');
    expect(result.current.failure).toBeNull();
    await act(async () => result.current.remove('c1'));
    expect(result.current.removing).toBeNull();
    // Tests run offline, so the request itself fails and is reported.
    expect(result.current.failure).toBeTruthy();
  });

  it('reports a code that could not be created', async () => {
    const { result } = await renderLogic(useFamily);
    await act(async () => result.current.createCode());
    expect(result.current.invite).toBeUndefined();
    expect(result.current.failure).toBeTruthy();
  });
});
