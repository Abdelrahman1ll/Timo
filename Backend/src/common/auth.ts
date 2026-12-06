import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export const Role = { PARENT: 'PARENT', CHILD: 'CHILD', ADMIN: 'ADMIN' } as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ROLES = 'roles';
/** Limits a route, or a whole controller, to accounts of these roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export interface AuthUser {
  id: string;
  sessionId: string;
  deviceId: string | null;
}

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user,
);
