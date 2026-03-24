import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { MailService } from './mail.service';
import { type Job } from 'bull';

@Processor('emails')
export class MailProcessor {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly mailService: MailService) {}

  @Process(`send-reset-email`)
  async handleSendResetEmail(
    job: Job<{ email: string; token: string }>,
  ): Promise<void> {
    const { email, token } = job.data;
    this.logger.log(`Bắt đầu xử lí đặt lại mật khẩu cho ${email}`);
    try {
      await this.mailService.sendForgotResetEmail(email, token);
    } catch (error) {
      this.logger.error(
        `Lỗi khi xử lí đặt lại mật khẩu cho ${email}: ${error instanceof Error ? error.message : `Không xac dinh`}`,
      );
      throw error;
    }
  }
}
