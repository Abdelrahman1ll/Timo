import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../../../config/env';

export const RESET_MINUTES = 15;

/** The message a person receives with their reset code, in both languages the app speaks. */
export function resetMessage(name: string, code: string) {
  const first = name.trim().split(/\s+/)[0] || '';
  return {
    subject: 'Timo: كود استعادة كلمة المرور / Password reset code',
    text: [
      `أهلاً ${first}،`,
      `كود استعادة كلمة المرور في تيمو: ${code}`,
      `الكود صالح لمدة ${RESET_MINUTES} دقيقة. لو ماطلبتش ده، تجاهل الرسالة.`,
      '',
      `Hi ${first},`,
      `Your Timo password reset code is: ${code}`,
      `It works for ${RESET_MINUTES} minutes. If you did not ask for it, ignore this email.`,
    ].join('\n'),
  };
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transport?: Transporter;

  constructor(private readonly config: ConfigService<Env, true>) {}

  private get configured() {
    return !!this.config.get('SMTP_HOST', { infer: true });
  }

  private connection() {
    this.transport ??= createTransport({
      host: this.config.get('SMTP_HOST', { infer: true }),
      port: this.config.get('SMTP_PORT', { infer: true }),
      // Port 465 speaks TLS from the first byte; the others upgrade with STARTTLS.
      secure: this.config.get('SMTP_PORT', { infer: true }) === 465,
      auth: this.config.get('SMTP_USER', { infer: true })
        ? { user: this.config.get('SMTP_USER', { infer: true }), pass: this.config.get('SMTP_PASSWORD', { infer: true }) }
        : undefined,
    });
    return this.transport;
  }

  async sendResetCode(to: string, name: string, code: string) {
    if (!this.configured) {
      // Without a mail server the code would be lost; show it to the developer, never in production.
      if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
        this.logger.error('SMTP_HOST is not set, so password reset emails cannot be sent');
      } else {
        this.logger.warn(`SMTP_HOST is not set. Reset code for ${to}: ${code}`);
      }
      return;
    }
    const { subject, text } = resetMessage(name, code);
    const from = this.config.get('SMTP_FROM', { infer: true }) || this.config.get('SMTP_USER', { infer: true });
    await this.connection().sendMail({ from, to, subject, text });
  }
}
