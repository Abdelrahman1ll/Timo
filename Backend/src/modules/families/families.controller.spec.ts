import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { FamiliesController } from './families.controller';
import { FamiliesService } from './families.service';

describe('FamiliesController', () => {
  const service = { overview: jest.fn(), rename: jest.fn(), removeChild: jest.fn() };
  let controller: FamiliesController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [FamiliesController],
      providers: [{ provide: FamiliesService, useValue: service }],
    });
    controller = (await builder.compile()).get(FamiliesController);
  });

  it('is for parents only', () => {
    expect(Reflect.getMetadata(ROLES, FamiliesController)).toEqual(['PARENT']);
  });

  it('acts on the caller family', async () => {
    await controller.overview(user);
    await controller.rename(user, { name: 'Home' });
    await controller.removeChild(user, 'c1');
    expect(service.overview).toHaveBeenCalledWith('u1');
    expect(service.rename).toHaveBeenCalledWith('u1', 'Home');
    expect(service.removeChild).toHaveBeenCalledWith('u1', 'c1');
  });
});
