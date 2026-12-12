import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { hash, verify } from 'argon2';
import { Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { updateRow } from '../../database/queries';
import { AuthService } from '../auth/auth.service';
import { DevicesService } from '../devices/devices.service';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly auth: AuthService,
    private readonly devices: DevicesService,
  ) {}

  async get(id: string) {
    return found(await this.users.findOneBy({ id }), 'User');
  }

  rename(id: string, name: string) {
    return updateRow(this.users, { id }, { name: name.trim() }, 'User');
  }

  private async assertPassword(id: string, password: string) {
    const user = found(await this.users.findOne({ where: { id }, select: { id: true, passwordHash: true } }), 'User');
    // 403, not 401: the session is valid and the app must not try to refresh it.
    if (!(await verify(user.passwordHash!, password))) throw new ForbiddenException('Incorrect password');
  }

  async changePassword(current: AuthUser, oldPassword: string, newPassword: string) {
    await this.assertPassword(current.id, oldPassword);
    await this.users.update({ id: current.id }, { passwordHash: await hash(newPassword) });
    await this.auth.revokeAll(current.id, current.sessionId);
  }

  /**
   * A supervised child deleting their account would leave their parent with nothing and free the
   * phone for a new account, so only the parent's password does it, and the parent is told first.
   */
  async delete(id: string, password?: string, parentPassword?: string) {
    const supervised = await this.devices.approveChildAction(id, 'DELETE_ACCOUNT', parentPassword);
    if (!supervised) await this.assertPassword(id, password ?? '');
    await this.users.delete({ id });
  }
}
