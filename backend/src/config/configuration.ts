/**
 * Centralise la lecture des variables d'environnement.
 * Chargé via `ConfigModule.forRoot({ load: [configuration] })`.
 */
export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '', 10) || 3000,
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000',
  // Adresse du site web : utilisée pour les liens partagés et les QR codes
  webBaseUrl: process.env.WEB_BASE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:8081',

  database: {
    url: process.env.DATABASE_URL,
    directUrl: process.env.DIRECT_URL,
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  },

  redis: {
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '', 10) || 6379,
    password: process.env.REDIS_PASSWORD,
    tls: process.env.REDIS_TLS === 'true',
  },

  sms: {
    // 'none' | 'textbee' | 'twilio'
    provider: process.env.SMS_PROVIDER || (process.env.TWILIO_ENABLED === 'true' ? 'twilio' : 'none'),
    textbee: {
      baseUrl: process.env.TEXTBEE_BASE_URL || 'https://api.textbee.dev',
      apiKey: process.env.TEXTBEE_API_KEY,
      deviceId: process.env.TEXTBEE_DEVICE_ID,
    },
  },

  twilio: {
    enabled: process.env.TWILIO_ENABLED === 'true',
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    fromNumber: process.env.TWILIO_FROM_NUMBER,
    messagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID,
  },

  storage: {
    driver: process.env.STORAGE_DRIVER ?? 'local',       // 'local' | 's3'
    s3: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? 'auto',
      bucket: process.env.S3_BUCKET,
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      publicUrl: process.env.S3_PUBLIC_URL,
    },
  },

  payments: {
    nita: {
      baseUrl: process.env.NITA_BASE_URL,
      apiKey: process.env.NITA_API_KEY,
      apiSecret: process.env.NITA_API_SECRET,
      webhookSecret: process.env.NITA_WEBHOOK_SECRET,
    },
    airtel: {
      baseUrl: process.env.AIRTEL_BASE_URL,
      clientId: process.env.AIRTEL_CLIENT_ID,
      clientSecret: process.env.AIRTEL_CLIENT_SECRET,
      country: process.env.AIRTEL_COUNTRY ?? 'NE',
      currency: process.env.AIRTEL_CURRENCY ?? 'XOF',
      webhookSecret: process.env.AIRTEL_WEBHOOK_SECRET,
    },
    moov:   { baseUrl: process.env.MOOV_BASE_URL,   apiKey: process.env.MOOV_API_KEY },
    zamani: { baseUrl: process.env.ZAMANI_BASE_URL, apiKey: process.env.ZAMANI_API_KEY },
    bukata: { baseUrl: process.env.BUKATA_BASE_URL, apiKey: process.env.BUKATA_API_KEY },
    alizza: { baseUrl: process.env.ALIZZA_BASE_URL, apiKey: process.env.ALIZZA_API_KEY },
  },
});
