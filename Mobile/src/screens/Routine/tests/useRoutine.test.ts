import { act } from '@testing-library/react-native';
import { makeRoutine, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { emptyItem, useRoutine, validateItem } from '../logic/useRoutine';

describe('useRoutine', () => {
  beforeEach(() => {
    jest.mocked(global.fetch)
      .mockReset()
      .mockImplementation(async () => {
        throw new TypeError('Network request failed');
      })
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
  });

  it('validates an item', () => {
    expect(validateItem(emptyItem('i', 'r'))).toBe('title');
    expect(validateItem({ ...emptyItem('i', 'r'), title: 'A', days: [] })).toBe('days');
  });

  it('creates a routine and completes an item', async () => {
    const store = signedInStore({ routines: [makeRoutine()] });
    const { result } = await renderLogic(useRoutine, store);
    await act(async () => result.current.setName('Evening'));
    await act(async () => result.current.create());
    expect(result.current.routines.map((r) => r.name)).toEqual(expect.arrayContaining(['Morning', 'Evening']));
    await act(async () => result.current.toggle('item-1', true));
    expect(result.current.routines[0].items[0].done).toBe(true);
    await act(async () => result.current.editItem(result.current.routines[0].items[0]));
    expect(result.current.editing?.item).not.toHaveProperty('done');
    expect(queued(store).map((op) => op.type)).toEqual(['item.complete']);
  });

  it('keeps an item draft open after rejection and closes after retry', async () => {
    jest.mocked(global.fetch)
      .mockReset()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Invalid time' }), { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const store = signedInStore({ routines: [makeRoutine()] });
    const { result } = await renderLogic(useRoutine, store);
    await act(async () => result.current.addItem('routine-1'));
    const item = { ...result.current.editing!.item, title: 'Water plants' };

    await act(async () => expect(await result.current.saveItem(item)).toBe(false));
    expect(result.current.editing).not.toBeNull();
    expect(result.current.itemFailure).toBe('Invalid time');

    await act(async () => expect(await result.current.saveItem(item)).toBe(true));
    expect(result.current.editing).toBeNull();
    expect(store.getState().data.snapshot.routines[0].items).toContainEqual(expect.objectContaining({ title: 'Water plants' }));
  });
});
