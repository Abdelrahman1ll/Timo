import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { emptyTask } from '../logic/taskForm';
import { TaskEditor } from '../TaskEditor';

describe('TaskEditor', () => {
  const props = { isNew: true, categories: [], onDelete: jest.fn(), onPostpone: jest.fn(), onCreateCategory: jest.fn() };

  it('refuses an untitled task, then saves a titled one', async () => {
    const onSave = jest.fn();
    await renderWithApp(<TaskEditor {...props} initial={emptyTask('t', null)} onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(screen.getByTestId('task-error')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-title'), 'Call mum');
    await fireEvent.press(screen.getByTestId('priority-URGENT'));
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Call mum', priority: 'URGENT' }));
  });

  it('shows independent start and due date/time pickers', async () => {
    await renderWithApp(<TaskEditor {...props} initial={emptyTask('t', '2026-12-08')} onSave={jest.fn()} />);
    expect(screen.getByTestId('task-start-date')).toBeTruthy();
    expect(screen.getByTestId('task-start')).toBeTruthy();
    expect(screen.getByTestId('task-due-date')).toBeTruthy();
    expect(screen.getByTestId('task-due-time')).toBeTruthy();
  });
});
