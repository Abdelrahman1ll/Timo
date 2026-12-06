import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MailerService, resetMessage } from './mailer.service';

const sendMail = jest.fn(async () => undefined);
jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail })) }));

describe('MailerService', () => {
  const setup = async (settings: Record<string, unknown>) => {
    const module = await Test.createTestingModule({
      providers: [MailerService, { provide: ConfigService, useValue: { get: (key: string) => settings[key] ?? '' } }],
    }).compile();
    return module.get(MailerService);
  };

  beforeEach(() => sendMail.mockClear());

  it('puts the code and its lifetime in both languages', () => {
    const { text, subject } = resetMessage('Sara Ali', '042517');
    expect(text).toContain('042517');
    expect(text).toContain('أهلاً Sara');
    expect(text).toContain('Hi Sara');
    expect(subject).toContain('Password reset');
  });

  it('sends through the configured server', async () => {
    const mailer = await setup({ SMTP_HOST: 'smtp.example.com', SMTP_PORT: 465, SMTP_USER: 'no-reply@example.com', SMTP_FROM: 'Timo <no-reply@example.com>' });
    await mailer.sendResetCode('sara@example.com', 'Sara', '123456');
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'sara@example.com', from: 'Timo <no-reply@example.com>' }));
  });

  it('sends nothing when no server is configured', async () => {
    const mailer = await setup({ NODE_ENV: 'production' });
    await mailer.sendResetCode('sara@example.com', 'Sara', '123456');
    expect(sendMail).not.toHaveBeenCalled();
  });
});
