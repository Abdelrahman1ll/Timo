import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { TargetEditor } from '../TargetEditor';

const group = { kind: 'group' as const, isNew: true, group: { id: 'g', name: '', color: '#000000' } };

describe('TargetEditor', () => {
  it('requires a group name', async () => {
    const onSave = jest.fn();
    await renderWithApp(<TargetEditor target={group} apps={[]} groups={[]} onSave={onSave} onRemove={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('target-save'));
    expect(onSave).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('group-name'), 'Games');
    await fireEvent.press(screen.getByTestId('target-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ group: expect.objectContaining({ name: 'Games' }) }), null, []);
  });
});
