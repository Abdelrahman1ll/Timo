export interface DayMetrics {
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  focusMinutes: number;
  focusGoalMinutes: number;
  /** null when no device reported usage that day. */
  screenMinutes: number | null;
  screenGoalMinutes: number;
}

const WEIGHTS = { tasks: 35, habits: 25, focus: 25, screen: 15 };

/**
 * 0-100. Only areas that had something to measure take part, and the weights are
 * rescaled over them, so a day without habits is not punished for it.
 */
export function productivityScore(m: DayMetrics): number | null {
  const parts: [number, number][] = [];
  if (m.tasksTotal) parts.push([WEIGHTS.tasks, m.tasksDone / m.tasksTotal]);
  if (m.habitsTotal) parts.push([WEIGHTS.habits, m.habitsDone / m.habitsTotal]);
  const active = parts.length > 0 || m.focusMinutes > 0 || m.screenMinutes !== null;
  if (!active) return null;
  parts.push([WEIGHTS.focus, Math.min(1, m.focusMinutes / m.focusGoalMinutes)]);
  if (m.screenMinutes !== null) {
    // Full marks within the goal, falling to zero at twice the goal.
    const over = Math.max(0, m.screenMinutes - m.screenGoalMinutes) / m.screenGoalMinutes;
    parts.push([WEIGHTS.screen, Math.max(0, 1 - over)]);
  }
  const weight = parts.reduce((sum, [w]) => sum + w, 0);
  return Math.round((parts.reduce((sum, [w, ratio]) => sum + w * ratio, 0) / weight) * 100);
}
