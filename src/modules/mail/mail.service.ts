import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

interface IEmailOptions {
  to: string;
  from?: string;
  subject: string;
  // text: string;

  cc?: string[];
  html?: string;
}

@Injectable()
export class MailService {
  private readonly mailLogger = new Logger(MailService.name);

  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('MAIL_HOST'),
      port: this.configService.get<number>('MAIL_PORT'),
      secure: false, // true for 465, false for other ports
      auth: {
        user: this.configService.get<string>('MAIL_USER'),
        pass: this.configService.get<string>('MAIL_PASSWORD'),
      },
    });
  }
  async send(emailOptions: IEmailOptions): Promise<nodemailer.SentMessageInfo> {
    const mailOption = {
      from: emailOptions.from || this.configService.get<string>('MAIL_FROM'),
      to: emailOptions.to,
      subject: emailOptions.subject,
      html: emailOptions.html,
    };
    try {
      const mailInfor: unknown = await this.transporter.sendMail(mailOption);
      return mailInfor;
    } catch (error) {
      this.mailLogger.error('Lỗi khi gửi email', error);
      throw new BadRequestException(
        `Không thể gửi email: ${error instanceof Error ? error.message : 'loi khong xac dinh'}`,
      );
    }
  }
  async sendForgotResetEmail(
    to: string,
    resetToken: string,
  ): Promise<nodemailer.SentMessageInfo> {
    const resetLink = `http://localhost:3000/reset-password?token=${resetToken}`;
    const subject = 'Yêu cầu đặt lại mật khẩu';
    const html = `<div>
    <p>Vui lòng nhấp vào liên kết bên dưới để đặt lại mật khẩu của bạn:</p>
                  <a href="${resetLink}">${resetLink}</a>
                  </div>`;
    return this.send({ to, subject, html });
  }
}
