import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { RuleEditor } from '../RuleEditor';

describe('RuleEditor', () => {
  it('saves a budget without offering temporary access', async () => {
    const onSave = jest.fn();
    await renderWithApp(<RuleEditor rule={null} busy={false} failure={null} onSave={onSave} onClear={jest.fn()} />);
    expect(screen.queryByText('Allow temporary access')).toBeNull();
    await fireEvent.press(screen.getByTestId('rule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ blocked: false }));
    expect(screen.queryByTestId('rule-clear')).toBeNull();
  });

  it('saves minutes that are still being typed when Save is pressed', async () => {
    const onSave = jest.fn();
    await renderWithApp(<RuleEditor rule={null} busy={false} failure={null} onSave={onSave} onClear={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('limit-minutes'));
    await fireEvent.changeText(screen.getByTestId('limit-minutes-input'), '90');
    await fireEvent.press(screen.getByTestId('rule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ form: expect.objectContaining({ minutes: 90 }) }));
  });

  it('passes a manually entered app budget through the parent rule save', async () => {
    const onSave = jest.fn();
    await renderWithApp(<RuleEditor rule={null} busy={false} failure={null} onSave={onSave} onClear={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('limit-minutes'));
    const input = screen.getByTestId('limit-minutes-input');
    await fireEvent.changeText(input, '240');
    await fireEvent(input, 'submitEditing');
    await fireEvent.press(screen.getByTestId('rule-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ form: expect.objectContaining({ minutes: 240 }) }));
  });
});
