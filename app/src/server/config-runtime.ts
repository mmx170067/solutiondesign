import { db } from './storage/database.js';
import { config } from './config.js';

export interface RuntimeConfig {
  openaiBaseUrl: string;
  openaiApiKey: string;
  chatModel: string;
  maxTokens: number;
  contextWindow: number;
  enableWebSearch: boolean;
  template: string;
  imageProvider: 'openai' | 'gemini';
  imageBaseUrl: string;
  imageApiKey: string;
  imageModel: string;
  imageSize: string;
  imageQuality: 'standard' | 'hd';
  imageResolution: string;
  imageAspectRatio: string;
  editableFileBaseUrl: string;
  editableFileApiKey: string;
}

export function getRuntimeConfig(userId?: string): RuntimeConfig {
  const base: RuntimeConfig = {
    openaiBaseUrl: config.openai.baseURL,
    openaiApiKey: config.openai.apiKey,
    chatModel: config.openai.chatModel,
    maxTokens: config.maxTokens,
    contextWindow: config.contextWindow,
    enableWebSearch: config.enableWebSearch,
    template: config.template,
    imageProvider: config.image.provider,
    imageBaseUrl: config.image.baseURL,
    imageApiKey: config.image.apiKey,
    imageModel: config.image.model,
    imageSize: config.image.size,
    imageQuality: config.image.quality,
    imageResolution: config.image.resolution,
    imageAspectRatio: config.image.aspectRatio,
    editableFileBaseUrl: config.editableFile.baseURL,
    editableFileApiKey: config.editableFile.apiKey,
  };

  if (!userId) return base;

  const rows = db.prepare('SELECT key, value FROM settings WHERE userId = ?').all(userId) as { key: string; value: string | null }[];

  for (const row of rows) {
    if (!row.value) continue;
    switch (row.key) {
      case 'openai_base_url': base.openaiBaseUrl = row.value; break;
      case 'openai_api_key': base.openaiApiKey = row.value; break;
      case 'chat_model': base.chatModel = row.value; break;
      case 'max_tokens': { const n = parseInt(row.value); base.maxTokens = Number.isFinite(n) ? n : base.maxTokens; break; }
      case 'context_window': { const n = parseInt(row.value); base.contextWindow = Number.isFinite(n) ? n : base.contextWindow; break; }
      case 'enable_web_search': base.enableWebSearch = row.value === 'true'; break;
      case 'template': base.template = row.value; break;
      case 'image_provider': base.imageProvider = ['openai', 'gemini'].includes(row.value) ? (row.value as 'openai' | 'gemini') : base.imageProvider; break;
      case 'image_base_url': base.imageBaseUrl = row.value; break;
      case 'image_api_key': base.imageApiKey = row.value; break;
      case 'image_model': base.imageModel = row.value; break;
      case 'image_size': base.imageSize = row.value; break;
      case 'image_quality': base.imageQuality = ['standard', 'hd'].includes(row.value) ? (row.value as 'standard' | 'hd') : base.imageQuality; break;
      case 'image_resolution': base.imageResolution = row.value; break;
      case 'image_aspect_ratio': base.imageAspectRatio = row.value; break;
      case 'editable_file_base_url': base.editableFileBaseUrl = row.value; break;
      case 'editable_file_api_key': base.editableFileApiKey = row.value; break;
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
