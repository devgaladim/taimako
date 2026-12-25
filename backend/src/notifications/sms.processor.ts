import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { SendSmsJob, SMS_QUEUE, SmsService } from './sms.service';

/**
 * Worker BullMQ qui consomme la file 'sms'.
 * En prod : lancé dans le même process que l'API (concurrency limitée à 5).
 * Pour scaler : extraire dans un service séparé avec le même code.
 */
@Processor(SMS_QUEUE, { concurrency: 5 })
export class SmsProcessor extends WorkerHost {
  constructor(private readonly sms: SmsService) {
    super();
  }

  async process(job: Job<SendSmsJob>): Promise<void> {
    const ok = await this.sms.sendSync(job.data.smsLogId);
    if (!ok) throw new Error('SMS send failed — retry');
  }
}
