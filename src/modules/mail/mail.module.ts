import { Module } from '@nestjs/common';
import { MailService } from './mail.service';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [],
  controllers: [],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
