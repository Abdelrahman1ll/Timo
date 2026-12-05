import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ItemEditor } from '../ItemEditor';
import { emptyItem } from '../logic/useRoutine';

describe('ItemEditor', () => {
  it('saves once the item has a title', async () => {
    const onSave = jest.fn();
    await renderWithApp(<ItemEditor initial={emptyItem('i', 'r')} isNew onSave={onSave} onDelete={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('item-save'));
    expect(onSave).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('item-title'), 'Walk');
    await fireEvent.press(screen.getByTestId('item-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Walk' }));
  });
});
