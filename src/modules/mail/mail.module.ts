import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { ConfigModule } from '@nestjs/config';
import { MailProcessor } from './mail.processer';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [ConfigModule],
  controllers: [],
  providers: [MailService, MailProcessor],
  exports: [MailService],
})
export class MailModule {}
