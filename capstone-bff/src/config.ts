import { config as loadEnv } from 'dotenv';

loadEnv();

function requiredInProd(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  if (value) {
    return value;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required env var: ${name}`);
  }
  return fallback;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:4200')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  sessionSecret: requiredInProd(
    'SESSION_SECRET',
    'dev-only-session-secret-change-me',
  ),
  playclay: {
    loginUrl: process.env.PLAYCLAY_LOGIN_URL ?? '',
    leadsUrl: process.env.PLAYCLAY_LEADS_URL ?? '',
    activityUrl: process.env.PLAYCLAY_ACTIVITY_URL ?? '',
    /** BFF → PlayClay timeout (DEF-004). Default 30s. */
    timeoutMs: Number(process.env.PLAYCLAY_TIMEOUT_MS ?? 30_000),
  },
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
    region: process.env.AWS_REGION ?? 'us-east-1',
    bedrockModelId:
      process.env.BEDROCK_MODEL_ID ?? 'global.anthropic.claude-haiku-5-5',
  },
};
