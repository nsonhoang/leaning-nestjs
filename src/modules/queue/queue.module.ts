import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';

import { MailModule } from '../mail/mail.module';
import { QueueService } from './queue.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'emails',
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
    MailModule,
  ],

  providers: [QueueService],
  exports: [QueueService],
})
export class QueueModule {}
