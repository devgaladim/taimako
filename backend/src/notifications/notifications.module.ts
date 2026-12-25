import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { SmsProcessor } from './sms.processor';
import { SMS_QUEUE, SmsService } from './sms.service';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // Support à la fois REDIS_URL et host/port séparés
        const url = config.get<string>('redis.url');
        if (url) {
          const u = new URL(url);
          return {
            connection: {
              host: u.hostname,
              port: parseInt(u.port || '6379', 10),
              password: u.password || undefined,
              username: u.username || undefined,
              tls: u.protocol === 'rediss:' ? {} : undefined,
            },
          };
        }
        return {
          connection: {
            host: config.get<string>('redis.host'),
            port: config.get<number>('redis.port'),
            password: config.get<string>('redis.password'),
            tls: config.get<boolean>('redis.tls') ? {} : undefined,
          },
        };
      },
    }),
    BullModule.registerQueue({ name: SMS_QUEUE }),
  ],
  providers: [SmsService, SmsProcessor, NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
