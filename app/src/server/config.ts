import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(rootDir, '.env') });

function resolveDir(dir: string): string {
  return path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
}

function safeInt(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = parseInt(val, 10);
  return Number.isFinite(n) ? n : fallback;
}

const VALID_IMAGE_PROVIDERS = ['openai', 'gemini'] as const;
const VALID_IMAGE_QUALITIES = ['standard', 'hd'] as const;

export const config = {
  port: safeInt(process.env.PORT, 4000),
  dataDir: process.env.DATA_DIR ? resolveDir(process.env.DATA_DIR) : path.join(rootDir, 'data'),
  jwtSecret: process.env.JWT_SECRET || (() => { throw new Error('JWT_SECRET required') })(),
  openai: {
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: process.env.OPENAI_API_KEY || (() => { throw new Error('OPENAI_API_KEY required') })(),
    chatModel: process.env.CHAT_MODEL || 'gpt-4o',
  },
  maxTokens: safeInt(process.env.MAX_TOKENS, 65535),
  contextWindow: safeInt(process.env.CONTEXT_WINDOW, 256000),
  enableWebSearch: process.env.ENABLE_WEB_SEARCH !== 'false',
  template: process.env.TEMPLATE || '1',
  editableFile: {
    baseURL: process.env.EDITABLE_FILE_BASE_URL || process.env.IMAGE_BASE_URL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: process.env.EDITABLE_FILE_API_KEY || process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY || '',
  },
  image: {
    provider: VALID_IMAGE_PROVIDERS.includes(process.env.IMAGE_PROVIDER as any) ? (process.env.IMAGE_PROVIDER as 'openai' | 'gemini') : 'openai',
    baseURL: process.env.IMAGE_BASE_URL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY || '',
    model: process.env.IMAGE_MODEL || '',
    size: process.env.IMAGE_SIZE || '1024x1024',
    quality: VALID_IMAGE_QUALITIES.includes(process.env.IMAGE_QUALITY as any) ? (process.env.IMAGE_QUALITY as 'standard' | 'hd') : 'standard',
    resolution: process.env.IMAGE_RESOLUTION || '2K',
    aspectRatio: process.env.IMAGE_ASPECT_RATIO || '16:9',
  },
};
