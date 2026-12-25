import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
    rawBody: true, // nécessaire pour vérifier la signature HMAC des webhooks
  });

  // Sécurité HTTP de base
  // « cross-origin » : le site web (autre adresse) doit pouvoir afficher les images et QR codes
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  // En développement (STORAGE_DRIVER=local), les images sont servies depuis ./uploads.
  // Les pièces d'identité (kyc/) ne sont jamais exposées.
  if ((process.env.STORAGE_DRIVER || 'local') === 'local') {
    app.useStaticAssets(join(process.cwd(), 'uploads', 'campaigns'), { prefix: '/uploads/campaigns/' });
  }

  // CORS ouvert par défaut (à restreindre en prod via env CORS_ORIGIN)
  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(',') : true,
    credentials: true,
  });

  // Validation automatique des DTO (class-validator)
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: false,
    transformOptions: { enableImplicitConversion: true },
  }));

  app.useGlobalFilters(new HttpExceptionFilter());

  // Préfixe API — identique au backend Django pour compatibilité avec le mobile
  app.setGlobalPrefix('api/v1', {
    exclude: ['healthz', 'c/:shortId/qr.png'],
  });

  const port = parseInt(process.env.PORT || '3000', 10);
  await app.listen(port, '0.0.0.0');
  console.log(`Taimako API prête sur http://0.0.0.0:${port}`);
}

bootstrap();
