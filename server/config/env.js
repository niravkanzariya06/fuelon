import dotenv from 'dotenv';

dotenv.config();

const parseAllowedOrigins = () => {
  const defaults = ['http://localhost:5173', 'https://fuelon-nu.vercel.app'];
  const configured = (process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const publicUrl = (process.env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');

  return Array.from(
    new Set([...defaults, ...configured, ...(publicUrl ? [publicUrl] : [])])
  );
};

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  allowedOrigins: parseAllowedOrigins(),
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || '',
  tavilyApiKey: process.env.TAVILY_API_KEY || '',
  serpApiKey: process.env.SERPAPI_API_KEY || '',
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  whatsappVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'companyiq_webhook_verify_token',
  whatsappAppSecret: process.env.WHATSAPP_APP_SECRET || '',
  whatsappApiVersion: process.env.WHATSAPP_API_VERSION || 'v20.0',
  publicAppUrl: process.env.PUBLIC_APP_URL || 'http://localhost:5173',
};

export default env;
