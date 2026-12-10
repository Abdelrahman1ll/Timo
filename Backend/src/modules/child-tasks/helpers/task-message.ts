const TEXTS = {
  ar: { added: 'مهمة جديدة من ولي أمرك', changed: 'ولي أمرك عدّل مهمة', removed: 'ولي أمرك حذف مهمة' },
  en: { added: 'New task from your parent', changed: 'Your parent changed a task', removed: 'Your parent removed a task' },
};
const SPOKEN = {
  ar: { added: 'مهمة جديدة: ', changed: 'تم تعديل مهمة: ', removed: 'تم حذف مهمة: ' },
  en: { added: 'New task: ', changed: 'Task changed: ', removed: 'Task removed: ' },
};

export type TaskChange = keyof typeof TEXTS.en;

/** The heading of the notification, and the sentence read aloud on the child's phone. */
export function taskChangeMessage(change: TaskChange, language: string, task: string) {
  const key = language === 'ar' ? 'ar' : 'en';
  return { title: TEXTS[key][change], spoken: SPOKEN[key][change] + task };
}
