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
});
