import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { LimitFields } from '../LimitFields';
import { toForm } from '../logic/limitForm';

describe('LimitFields', () => {
  it('reports a changed budget', async () => {
    const onChange = jest.fn();
    await renderWithApp(<LimitFields form={toForm()} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('limit-minutes-up'));
    expect(onChange).toHaveBeenCalledWith({ minutes: 65 });
  });
});
