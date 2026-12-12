import { Injectable, type Type } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../../../common/auth';
import { RangeQueryDto } from '../../../common/range.dto';
import { CreateAlarmDto } from '../../alarms/dto/create-alarm.dto';
import { AlarmsService } from '../../alarms/alarms.service';
import { ChildReportsService } from '../../child-reports/child-reports.service';
import { ChildTasksService } from '../../child-tasks/child-tasks.service';
import { CreateChildTaskDto, UpdateChildTaskDto } from '../../child-tasks/dto/child-task.dto';
import { FocusService } from '../../focus/focus.service';
import { CreateHabitDto } from '../../habits/dto/create-habit.dto';
import { UpdateHabitDto } from '../../habits/dto/update-habit.dto';
import { HabitsService } from '../../habits/habits.service';
import { SetRuleDto } from '../../restrictions/dto/set-rule.dto';
import { RestrictionsService } from '../../restrictions/restrictions.service';
import { CreateRoutineDto } from '../../routines/dto/create-routine.dto';
import { UpdateRoutineDto } from '../../routines/dto/update-routine.dto';
import { RoutinesService } from '../../routines/routines.service';
import { AnalyticsService } from '../../analytics/analytics.service';
import { AppLimitsService } from '../../app-limits/app-limits.service';
import { ApplicationsService } from '../../applications/applications.service';
import { CreateGroupDto } from '../../applications/dto/create-group.dto';
import { FamiliesService } from '../../families/families.service';
import { SaveSessionDto } from '../../focus/dto/save-session.dto';
import { NotificationsService } from '../../notifications/notifications.service';
import { RemindersService } from '../../reminders/reminders.service';
import { RoutineItemDto } from '../../routines/dto/routine-item.dto';
import { UpdateRoutineItemDto } from '../../routines/dto/update-routine-item.dto';
import { UpdateSettingsDto } from '../../settings/dto/update-settings.dto';
import { SettingsService } from '../../settings/settings.service';
import { CategoryDto } from '../../tasks/dto/category.dto';
import { PostponeDto } from '../../tasks/dto/postpone.dto';
import { UpdateCategoryDto } from '../../tasks/dto/update-category.dto';
import { UsersService } from '../../users/users.service';
import { UpdateTaskDto } from '../../tasks/dto/update-task.dto';
import { TasksService } from '../../tasks/tasks.service';

type Args = Record<string, unknown>;
type Run = (user: AuthUser, args: Args) => unknown;

const text = { type: 'string' };
const number = { type: 'integer' };
const flag = { type: 'boolean' };
const day = { type: 'string', description: 'Local date YYYY-MM-DD.' };
const child = { childId: { type: 'string', description: 'From list_children.' } };
const id = { id: { type: 'string', description: 'UUID from the matching list tool.' } };
const habit = {
  title: text,
  description: text,
  frequency: text,
  days: { type: 'array', items: number, description: 'Weekdays 0 (Sunday) to 6.' },
  targetCount: number,
  reminderTime: { type: 'string', description: 'HH:mm' },
};
const task = { title: text, description: text, date: day, dueTime: { type: 'string', description: 'HH:mm' }, priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'] } };

const today = () => new Date().toISOString().slice(0, 10);
const str = (value: unknown) => String(value ?? '');
const on = (value: unknown) => (typeof value === 'string' && value ? value : today());

/** Arguments are checked exactly as the app's own requests are: unknown or wrong fields are refused. */
async function checked<T extends object>(dto: Type<T>, args: Args, ...without: string[]): Promise<T> {
  const body = Object.fromEntries(Object.entries(args).filter(([key]) => !without.includes(key)));
  const value = plainToInstance(dto, body);
  const errors = await validate(value, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length) throw new Error(`Invalid arguments: ${errors.map((error) => error.property).join(', ')}`);
  return value;
}

/**
 * The rest of the app, for an assistant acting as the signed-in person. Each tool calls the same
 * service as the app's screens, so a parent reaches only their own children.
 */
@Injectable()
export class AppTools {
  constructor(private readonly modules: ModuleRef) {}

  private service<T>(type: Type<T>): T {
    return this.modules.get(type, { strict: false });
  }

  private readonly tools: [string, string, Args, string[], Run][] = [
    ['update_task', 'Change one of your tasks.', { ...id, ...task }, ['id'], async (user, args) =>
      this.service(TasksService).update(user, str(args.id), await checked(UpdateTaskDto, args, 'id'))],
    ['delete_task', 'Delete one of your tasks.', id, ['id'], (user, args) => this.service(TasksService).remove(user, str(args.id))],
    ['list_habits', 'Your habits and their progress on a date.', { date: day }, [], (user, args) => this.service(HabitsService).list(user.id, on(args.date))],
    ['create_habit', 'Add a habit.', { ...habit, startDate: day }, ['title'], async (user, args) =>
      this.service(HabitsService).create(user, await checked(CreateHabitDto, { startDate: today(), ...args }))],
    ['update_habit', 'Change or archive a habit.', { ...id, ...habit, archived: flag }, ['id'], async (user, args) =>
      this.service(HabitsService).update(user, str(args.id), await checked(UpdateHabitDto, args, 'id'))],
    ['delete_habit', 'Delete a habit.', id, ['id'], (user, args) => this.service(HabitsService).remove(user, str(args.id))],
    ['record_habit', 'Set how many times a habit was done on a date.', { ...id, date: day, count: number }, ['id', 'count'], (user, args) =>
      this.service(HabitsService).record(user, str(args.id), on(args.date), Math.max(0, Math.trunc(Number(args.count) || 0)))],
    ['list_routines', 'Your routines and their items.', { date: day }, [], (user, args) => this.service(RoutinesService).list(user.id, on(args.date))],
    ['create_routine', 'Add a routine with its items.', { name: text, items: { type: 'array', items: { type: 'object', properties: { title: text, startTime: text, endTime: text } } } }, ['name'], async (user, args) =>
      this.service(RoutinesService).create(user, await checked(CreateRoutineDto, args))],
    ['update_routine', 'Rename, pause or resume a routine.', { ...id, name: text, isActive: flag }, ['id'], async (user, args) =>
      this.service(RoutinesService).update(user, str(args.id), await checked(UpdateRoutineDto, args, 'id'))],
    ['delete_routine', 'Delete a routine.', id, ['id'], (user, args) => this.service(RoutinesService).remove(user, str(args.id))],
    ['focus_stats', 'Your focus-session statistics.', { date: day }, [], (user, args) => this.service(FocusService).stats(user.id, on(args.date))],

    ['postpone_task', 'Move a task to another date.', { ...id, date: day, dueTime: text }, ['id', 'date'], async (user, args) =>
      this.service(TasksService).postpone(user, str(args.id), await checked(PostponeDto, { date: args.date, dueTime: args.dueTime }))],
    ['list_categories', 'Your task categories.', {}, [], (user) => this.service(TasksService).categories(user.id)],
    ['create_category', 'Add a task category.', { name: text, color: { type: 'string', description: '#RRGGBB' } }, ['name'], async (user, args) =>
      this.service(TasksService).createCategory(user, await checked(CategoryDto, args))],
    ['update_category', 'Rename or recolour a category.', { ...id, name: text, color: text }, ['id'], async (user, args) =>
      this.service(TasksService).updateCategory(user, str(args.id), await checked(UpdateCategoryDto, args, 'id'))],
    ['delete_category', 'Delete a category.', id, ['id'], (user, args) => this.service(TasksService).removeCategory(user, str(args.id))],
    ['add_routine_item', 'Add a step to a routine.', { routineId: text, title: text, startTime: text, endTime: text }, ['routineId', 'title', 'startTime'], async (user, args) =>
      this.service(RoutinesService).addItem(user, str(args.routineId), await checked(RoutineItemDto, args, 'routineId'))],
    ['update_routine_item', 'Change a routine step.', { ...id, title: text, startTime: text, endTime: text }, ['id'], async (user, args) =>
      this.service(RoutinesService).updateItem(user, str(args.id), await checked(UpdateRoutineItemDto, args, 'id'))],
    ['delete_routine_item', 'Delete a routine step.', id, ['id'], (user, args) => this.service(RoutinesService).removeItem(user, str(args.id))],
    ['complete_routine_item', 'Mark a routine step done or not on a date.', { ...id, date: day, completed: flag }, ['id', 'completed'], (user, args) =>
      this.service(RoutinesService).setCompleted(user, str(args.id), on(args.date), args.completed === true)],
    ['list_focus_sessions', 'Your focus sessions between two dates.', { from: day, to: day }, [], (user, args) =>
      this.service(FocusService).list(user.id, on(args.from), on(args.to))],
    ['record_focus_session', 'Save a focus session.', { plannedMinutes: number, actualSeconds: number, status: text, startedAt: text, localDate: day, label: text }, ['plannedMinutes', 'status'], async (user, args) =>
      this.service(FocusService).save(user, randomUUID(), await checked(SaveSessionDto, { startedAt: new Date().toISOString(), localDate: today(), ...args }))],
    ['delete_focus_session', 'Delete a focus session.', id, ['id'], (user, args) => this.service(FocusService).remove(user.id, str(args.id))],
    ['get_settings', 'Your app settings.', {}, [], (user) => this.service(SettingsService).get(user.id)],
    ['update_settings', 'Change app settings: language (ar or en), theme, reminders, focus and screen goals.', { language: text, theme: text, timezone: text, notificationsEnabled: flag, soundEnabled: flag, vibrationEnabled: flag, focusMinutes: number, dailyFocusGoalMinutes: number, dailyScreenGoalMinutes: number }, [], async (user, args) =>
      this.service(SettingsService).update(user.id, await checked(UpdateSettingsDto, args))],
    ['get_profile', 'Your name and account type.', {}, [], (user) => this.service(UsersService).get(user.id)],
    ['rename_profile', 'Change your display name.', { name: text }, ['name'], (user, args) => this.service(UsersService).rename(user.id, str(args.name).trim().slice(0, 80))],
    ['list_notifications', 'Your notifications.', {}, [], (user) => this.service(NotificationsService).list(user.id, {})],
    ['mark_all_notifications_read', 'Mark every notification read.', {}, [], (user) => this.service(NotificationsService).markAllRead(user.id)],
    ['delete_notification', 'Delete a notification.', id, ['id'], (user, args) => this.service(NotificationsService).remove(user.id, str(args.id))],
    ['list_reminders', 'Upcoming reminders between two dates.', { from: day, to: day }, [], (user, args) =>
      this.service(RemindersService).upcoming(user.id, on(args.from), on(args.to))],
    ['snooze_reminder', 'Put a reminder off by some minutes.', { ...id, minutes: number }, ['id'], (user, args) =>
      this.service(RemindersService).snooze(user, str(args.id), Number(args.minutes) || undefined)],
    ['activity_report', 'Your tasks, habits, focus and screen time between two dates.', { from: day, to: day }, [], (user, args) =>
      this.service(AnalyticsService).report(user.id, on(args.from), on(args.to))],
    ['delete_app_limit', 'Remove one of your own app limits.', id, ['id'], (user, args) => this.service(AppLimitsService).remove(user, str(args.id))],
    ['list_app_groups', 'Your app groups.', {}, [], (user) => this.service(ApplicationsService).groups(user.id)],
    ['create_app_group', 'Group apps together.', { name: text, applicationIds: { type: 'array', items: text } }, ['name'], async (user, args) =>
      this.service(ApplicationsService).createGroup(user, await checked(CreateGroupDto, args))],
    ['delete_app_group', 'Delete an app group.', id, ['id'], (user, args) => this.service(ApplicationsService).removeGroup(user, str(args.id))],
    ['rename_family', 'Parent: rename your family.', { name: text }, ['name'], (user, args) => this.service(FamiliesService).rename(user.id, str(args.name).trim().slice(0, 80))],

    ['list_children', 'Parent: your children and their phones. Use this first for anything about a child.', {}, [], (user) =>
      this.service(ChildReportsService).dashboard(user.id)],
    ['child_report', 'Parent: a child’s screen time and activity between two dates.', { ...child, from: day, to: day }, ['childId'], async (user, args) =>
      this.service(ChildReportsService).report(user.id, str(args.childId), await checked(RangeQueryDto, { from: on(args.from), to: on(args.to) }))],
    ['list_child_tasks', 'Parent: the tasks of a child.', child, ['childId'], (user, args) => this.service(ChildTasksService).overview(user.id, str(args.childId))],
    ['add_child_task', 'Parent: give a child a task.', { ...child, ...task }, ['childId', 'title'], async (user, args) =>
      this.service(ChildTasksService).create(user, str(args.childId), await checked(CreateChildTaskDto, { date: today(), ...args }, 'childId'))],
    ['update_child_task', 'Parent: change a child’s task.', { ...child, ...id, ...task }, ['childId', 'id'], async (user, args) =>
      this.service(ChildTasksService).update(user, str(args.childId), str(args.id), await checked(UpdateChildTaskDto, args, 'childId', 'id'))],
    ['delete_child_task', 'Parent: remove a child’s task.', { ...child, ...id }, ['childId', 'id'], (user, args) =>
      this.service(ChildTasksService).remove(user, str(args.childId), str(args.id))],
    ['list_child_alarms', 'Parent: alarms sent to a child.', child, ['childId'], (user, args) => this.service(AlarmsService).list(user.id, str(args.childId))],
    ['send_child_alarm', 'Parent: ring an alarm on a child’s phone, now or at fireAt (ISO 8601).', { ...child, title: text, message: text, fireAt: text, repeatMinutes: number, repeats: number }, ['childId', 'title'], async (user, args) =>
      this.service(AlarmsService).create(user.id, str(args.childId), await checked(CreateAlarmDto, args, 'childId'))],
    ['delete_child_alarm', 'Parent: delete an alarm.', { ...child, ...id }, ['childId', 'id'], (user, args) =>
      this.service(AlarmsService).remove(user.id, str(args.childId), str(args.id))],
    ['child_restrictions', 'Parent: a child’s installed apps and the rules on them.', child, ['childId'], (user, args) =>
      this.service(RestrictionsService).overview(user.id, str(args.childId))],
    ['set_child_rule', 'Parent: block or limit an app (or the whole phone) on a child’s phone. appIdentifier comes from child_restrictions.', { ...child, appIdentifier: text, blocked: flag, dailyMinutes: number }, ['childId', 'appIdentifier'], async (user, args) =>
      this.service(RestrictionsService).setRule(user.id, str(args.childId), await checked(SetRuleDto, args, 'childId'))],
    ['remove_child_rule', 'Parent: lift a rule.', { ...child, ...id }, ['childId', 'id'], (user, args) =>
      this.service(RestrictionsService).removeRule(user.id, str(args.childId), str(args.id))],
  ];

  list() {
    return this.tools.map(([name, description, properties, required]) => ({
      name,
      description,
      inputSchema: { type: 'object', properties, ...(required.length ? { required } : {}) },
    }));
  }

  has(name: string) {
    return this.tools.some(([tool]) => tool === name);
  }

  async call(user: AuthUser, name: string, args: Args) {
    const tool = this.tools.find(([candidate]) => candidate === name);
    if (!tool) throw new Error(`Unknown tool: ${name}`);
    return (await tool[4](user, args)) ?? { ok: true };
  }
}
