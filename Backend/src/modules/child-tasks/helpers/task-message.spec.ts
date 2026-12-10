import { taskChangeMessage } from './task-message';

describe('taskChangeMessage', () => {
  it('names the task in the child’s language', () => {
    expect(taskChangeMessage('added', 'ar', 'درس عربي').spoken).toBe('مهمة جديدة: درس عربي');
    expect(taskChangeMessage('removed', 'en', 'Math').title).toBe('Your parent removed a task');
  });
});
