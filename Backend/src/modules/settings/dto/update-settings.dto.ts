import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { IsTimezone } from '../../../common/validators';

export class UpdateSettingsDto {
  @IsOptional() @IsTimezone() timezone?: string;
  @IsOptional() @IsIn(['en', 'ar']) language?: string;
  @IsOptional() @IsIn(['system', 'light', 'dark']) theme?: string;
  @IsOptional() @IsInt() @Min(1) @Max(7) weekStartsOn?: number;
  @IsOptional() @IsBoolean() notificationsEnabled?: boolean;
  @IsOptional() @IsBoolean() soundEnabled?: boolean;
  @IsOptional() @IsBoolean() vibrationEnabled?: boolean;
  @IsOptional() @IsBoolean() taskReminders?: boolean;
  @IsOptional() @IsBoolean() routineReminders?: boolean;
  @IsOptional() @IsBoolean() habitReminders?: boolean;
  @IsOptional() @IsBoolean() limitWarnings?: boolean;
  @IsOptional() @IsBoolean() announcements?: boolean;
  @IsOptional() @IsInt() @Min(50) @Max(95) limitWarningPercent?: number;
  @IsOptional() @IsInt() @Min(1) @Max(120) snoozeMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(240) focusMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(60) shortBreakMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(90) longBreakMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(12) sessionsBeforeLong?: number;
  @IsOptional() @IsInt() @Min(15) @Max(960) dailyFocusGoalMinutes?: number;
  @IsOptional() @IsInt() @Min(15) @Max(1440) dailyScreenGoalMinutes?: number;

  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) @MaxLength(255, { each: true })
  focusAllowedApps?: string[];
}
