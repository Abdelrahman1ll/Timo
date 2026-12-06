import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { verify } from 'argon2';
import { Repository } from 'typeorm';
import { FamilyMember } from '../families/entities/family-member.entity';
import { Family } from '../families/entities/family.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class UninstallGuardService {
  constructor(
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /**
   * Checks the password a child typed against their parent's. A child nobody supervises has no parent
   * password to ask for, so nothing stops them. A wrong password is 403, not 401: the child's session
   * is fine and the app must not try to refresh it.
   */
  async verify(childId: string, password: string) {
    const member = await this.members.findOneBy({ childId });
    if (!member) return;
    const family = await this.families.findOneBy({ id: member.familyId });
    const parent =
      family && (await this.users.findOne({ where: { id: family.parentId }, select: { id: true, passwordHash: true } }));
    if (!parent?.passwordHash) return;
    if (!(await verify(parent.passwordHash, password))) throw new ForbiddenException('Incorrect parent password');
  }
}
