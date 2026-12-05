import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ROLES, type Role } from '../../../common/auth';
import { User } from '../../users/entities/user.entity';

/** Enforces @Roles(). Runs after AuthGuard, which puts the caller on the request. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [context.getHandler(), context.getClass()]);
    if (!roles) return true;
    const { user } = context.switchToHttp().getRequest();
    // Read from the database rather than the token, which could outlive the account.
    if (user && (await this.users.existsBy({ id: user.id, role: In(roles) }))) return true;
    throw new ForbiddenException('Not available for this account type');
  }
}
