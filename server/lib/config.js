// Environment configuration — single source of truth for all server settings.
// Valid environments: development, test, staging, production.
// Demo data exists only in browser JS and never enters the server pipeline.

const VALID_ENVS = ['development', 'test', 'staging', 'production'];

const NODE_ENV = process.env.NODE_ENV || 'development';
if (!VALID_ENVS.includes(NODE_ENV)) {
  console.error(`Invalid NODE_ENV "${NODE_ENV}". Must be one of: ${VALID_ENVS.join(', ')}`);
  process.exit(1);
}

const config = {
  env: NODE_ENV,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  isStaging: NODE_ENV === 'staging',
  isDev: NODE_ENV === 'development',

  port: Number(process.env.PORT) || 3000,

  sessionSecret: process.env.SESSION_SECRET || null,

  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:3000,http://127.0.0.1:8081').split(','),

  session: {
    name: 'lofti.sid',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },

  rateLimit: {
    auth: { windowMs: 15 * 60 * 1000, max: 20 },
    api: { max: 100 },
  },

  // Feature flags — server-controlled, all false until provider is integrated
  features: {
    PAYMENTS_ENABLED: process.env.FEATURE_PAYMENTS === 'true',
    IDENTITY_VERIFICATION_ENABLED: process.env.FEATURE_IDENTITY === 'true',
    ELECTRONIC_SIGNATURE_ENABLED: process.env.FEATURE_SIGNATURE === 'true',
    EMAIL_NOTIFICATIONS_ENABLED: process.env.FEATURE_EMAIL === 'true',
    SMS_NOTIFICATIONS_ENABLED: process.env.FEATURE_SMS === 'true',
    CLOUD_STORAGE_ENABLED: process.env.FEATURE_STORAGE === 'true',
    GEOCODING_ENABLED: process.env.FEATURE_GEOCODING === 'true',
  },
};

if ((config.isProd || config.isStaging) && !config.sessionSecret) {
  console.error('SESSION_SECRET required in production/staging. Set it in .env');
  process.exit(1);
}

if (config.isDev && !config.sessionSecret) {
  config.sessionSecret = 'lofti-dev-secret-not-for-production';
}

if (config.isTest && !config.sessionSecret) {
  config.sessionSecret = 'lofti-test-secret';
}

export default config;
