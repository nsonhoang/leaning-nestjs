import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { ConfigModule } from '@nestjs/config';

// import { LocalStrategy } from './local.strategy';

@Module({
  imports: [ConfigModule],
  controllers: [],
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
