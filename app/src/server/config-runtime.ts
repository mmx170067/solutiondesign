import { db } from './storage/database.js';
import { config } from './config.js';

export interface RuntimeConfig {
  openaiBaseUrl: string;
  openaiApiKey: string;
  chatModel: string;
  imageModel: string;
}

// 合并环境变量与 DB 用户设置，DB 设置优先
export function getRuntimeConfig(userId?: string): RuntimeConfig {
  const base: RuntimeConfig = {
    openaiBaseUrl: config.openai.baseURL,
    openaiApiKey: config.openai.apiKey,
    chatModel: config.openai.chatModel,
    imageModel: config.openai.imageModel,
  };

  if (!userId) return base;

  const rows = db.prepare('SELECT key, value FROM settings WHERE userId = ?').all(userId) as { key: string; value: string | null }[];

  for (const row of rows) {
    if (!row.value) continue;
    switch (row.key) {
      case 'openai_base_url': base.openaiBaseUrl = row.value; break;
      case 'openai_api_key': base.openaiApiKey = row.value; break;
      case 'chat_model': base.chatModel = row.value; break;
      case 'image_model': base.imageModel = row.value; break;
    }
  }

  return base;
}

// 获取单值
export function getSetting(userId: string, key: string): string | undefined {
  const row = db.prepare('SELECT value FROM settings WHERE userId = ? AND key = ?').get(userId, key) as any;
  return row?.value ?? undefined;
}

// 设置单值
export function setSetting(userId: string, key: string, value: string): void {
  db.prepare(`
    INSERT INTO settings (id, userId, key, value, updatedAt) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(userId, key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt
  `).run(`${userId}_${key}`, userId, key, value, Date.now());
}
