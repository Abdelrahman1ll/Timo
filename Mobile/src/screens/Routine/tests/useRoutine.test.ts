import { act } from '@testing-library/react-native';
import { makeRoutine, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { emptyItem, useRoutine, validateItem } from '../logic/useRoutine';

describe('useRoutine', () => {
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
    expect(queued(store).map((op) => op.type)).toEqual(['routine.create', 'item.complete']);
  });
});
