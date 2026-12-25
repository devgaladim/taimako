import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Prisma, SmsKind, SmsStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const SMS_QUEUE = 'sms';

export interface SendSmsJob {
  smsLogId: number;
}

/**
 * Enfile un SMS pour envoi asynchrone via BullMQ.
 * - `dedupeKey` unique par événement métier → un SMS max même si le webhook est rejoué
 * - Fallback en envoi synchrone si BullMQ est indisponible (dev)
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @InjectQueue(SMS_QUEUE) private readonly queue: Queue<SendSmsJob>,
  ) {}

  async enqueue(params: {
    kind: SmsKind;
    to: string;
    body: string;
    dedupeKey: string;
  }): Promise<void> {
    const to = this.normalize(params.to);
    if (!to) return;

    try {
      const log = await this.prisma.smsLog.create({
        data: {
          kind: params.kind,
          toNumber: to,
          body: params.body.slice(0, 320),
          dedupeKey: params.dedupeKey,
        },
      });
      await this.queue.add(
        'send',
        { smsLogId: log.id },
        {
          jobId: `sms-${log.id}`,                 // dédup au niveau BullMQ aussi
          attempts: 3,
          backoff: { type: 'exponential', delay: 60_000 },
          removeOnComplete: 100,
          removeOnFail: 500,
        },
      );
    } catch (e) {
      // P2002 = dedupeKey déjà pris → un SMS a déjà été enfilé pour cet événement
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return;
      this.logger.error(`enqueue SMS failed: ${(e as Error).message}`);
    }
  }

  /**
   * Envoi effectif via textbee ou Twilio. Appelé par le processor BullMQ.
   * Retourne true si envoi OK (ou skipped), false pour déclencher un retry.
   */
  async sendSync(smsLogId: number): Promise<boolean> {
    const log = await this.prisma.smsLog.findUnique({ where: { id: smsLogId } });
    if (!log) return true;
    if (log.status === SmsStatus.sent || log.status === SmsStatus.skipped) return true;

    const sms = this.config.get('sms') as any;
    if (sms.provider !== 'textbee' && sms.provider !== 'twilio') {
      await this.prisma.smsLog.update({
        where: { id: log.id },
        data: { status: SmsStatus.skipped, error: 'Envoi désactivé (SMS_PROVIDER=none)' },
      });
      this.logger.log(`[SMS SKIPPED] ${log.kind} → ${log.toNumber} : ${log.body}`);
      return true;
    }

    try {
      const providerSid =
        sms.provider === 'textbee'
          ? await this.sendTextbee(sms.textbee, log.toNumber, log.body, log.dedupeKey)
          : await this.sendTwilio(log.toNumber, log.body);
      await this.prisma.smsLog.update({
        where: { id: log.id },
        data: { status: SmsStatus.sent, providerSid, error: '', sentAt: new Date() },
      });
      return true;
    } catch (e) {
      const err = (e as Error).message?.slice(0, 250);
      await this.prisma.smsLog.update({
        where: { id: log.id },
        data: { status: SmsStatus.failed, error: err },
      });
      this.logger.error(`SMS ${sms.provider} failed for ${log.id}: ${err}`);
      return false;                     // → BullMQ retry
    }
  }

  /** Passerelle textbee : le SMS part d'un téléphone Android avec sa propre carte SIM. */
  private async sendTextbee(cfg: any, to: string, body: string, key: string): Promise<string> {
    if (!cfg.apiKey) throw new Error('TEXTBEE_API_KEY manquante');
    const res = await fetch(`${cfg.baseUrl}/api/v1/gateway/send-sms`, {
      method: 'POST',
      headers: {
        'x-api-key': cfg.apiKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        recipients: [to],
        message: body,
        ...(cfg.deviceId ? { deviceId: cfg.deviceId } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`textbee HTTP ${res.status}`);
    const data: any = await res.json().catch(() => ({}));
    return String(data?.data?.smsBatchId ?? '');
  }

  private async sendTwilio(to: string, body: string): Promise<string> {
    const cfg = this.config.get('twilio') as any;
    // Import dynamique : évite d'exiger le SDK Twilio si non utilisé
    const twilio = (await import('twilio')).default(cfg.accountSid, cfg.authToken);
    const opts: any = { to, body };
    if (cfg.messagingServiceSid) opts.messagingServiceSid = cfg.messagingServiceSid;
    else opts.from = cfg.fromNumber;
    return (await twilio.messages.create(opts)).sid;
  }

  /** Normalise en E.164 (+227XXXXXXXX). */
  private normalize(phone: string): string {
    if (!phone) return '';
    let s = String(phone).trim().replace(/[\s-]/g, '');
    if (s.startsWith('+')) return s;
    if (s.startsWith('00')) return '+' + s.slice(2);
    if (s.startsWith('227')) return '+' + s;
    if (/^\d{8}$/.test(s)) return '+227' + s;
    return s;
  }
}
