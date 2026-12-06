import { ForbiddenException } from '@nestjs/common';
import { hash } from 'argon2';
import { build } from '../../../test/support/mocks';
import { FamilyMember } from '../families/entities/family-member.entity';
import { Family } from '../families/entities/family.entity';
import { User } from '../users/entities/user.entity';
import { UninstallGuardService } from './uninstall-guard.service';

describe('UninstallGuardService', () => {
  const setup = async (supervised = true) => {
    const built = await build(UninstallGuardService, [FamilyMember, Family, User]);
    if (supervised) {
      built.repo(FamilyMember).findOneBy.mockResolvedValue({ childId: 'c1', familyId: 'f1' });
      built.repo(Family).findOneBy.mockResolvedValue({ id: 'f1', parentId: 'p1' });
      built.repo(User).findOne.mockResolvedValue({ id: 'p1', passwordHash: await hash('parent-secret') });
    }
    return built;
  };

  it('accepts the parent password', async () => {
    const { subject } = await setup();
    await expect(subject.verify('c1', 'parent-secret')).resolves.toBeUndefined();
  });

  it('refuses any other password with 403', async () => {
    const { subject } = await setup();
    await expect(subject.verify('c1', 'guess')).rejects.toThrow(ForbiddenException);
  });

  it('has no password to ask for when no parent supervises the child', async () => {
    const { subject, repo } = await setup(false);
    await expect(subject.verify('c1', 'anything')).resolves.toBeUndefined();
    expect(repo(User).findOne).not.toHaveBeenCalled();
  });
});
