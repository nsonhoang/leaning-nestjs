import { InjectQueue } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import { JobOptions, type Queue } from 'bull';

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  constructor(@InjectQueue('emails') private readonly emailQueue: Queue) {}

  async addJob<T>(jobName: string, data: T, options: JobOptions | undefined) {
    try {
      await this.emailQueue.add(jobName, data, options);
      this.logger.log(
        `Đã thêm công việc ${jobName} vào hàng đợi với dữ liệu: ${JSON.stringify(data)}`,
      );
    } catch (error) {
      this.logger.error(
        `Lỗi khi thêm công việc ${jobName} vào hàng đợi ${error instanceof Error ? error.message : `Khoongxacdinh`}`,
      );
      throw error;
    }
  }
}
