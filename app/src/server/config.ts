import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(rootDir, '.env') });

function resolveDir(dir: string): string {
  return path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
}

export const config = {
  port: parseInt(process.env.PORT || '4000'),
  dataDir: process.env.DATA_DIR ? resolveDir(process.env.DATA_DIR) : path.join(rootDir, 'data'),
  jwtSecret: process.env.JWT_SECRET || (() => { throw new Error('JWT_SECRET required') })(),
  openai: {
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: process.env.OPENAI_API_KEY || (() => { throw new Error('OPENAI_API_KEY required') })(),
    chatModel: process.env.CHAT_MODEL || 'gpt-4o',
    imageModel: process.env.IMAGE_MODEL || 'gpt-image-2',
  },
  search: {
    provider: process.env.SEARCH_PROVIDER || 'bocha',
    apiKey: process.env.SEARCH_API_KEY || '',
  },
};
