import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';

@SkipThrottle()
@Controller('healthz')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Utilisé par Render (Health Check Path) pour savoir si le container est OK.
   * Retourne 503 si la DB ne répond pas → Render coupe le trafic vers cette instance.
   */
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'up', ts: new Date().toISOString() };
    } catch (e) {
      throw new ServiceUnavailableException('Base de données injoignable');
    }
  }
}
