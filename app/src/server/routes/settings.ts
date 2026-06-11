import { Router } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { getRuntimeConfig, setSetting } from '../config-runtime.js';

export const settingsRouter = Router();

settingsRouter.get('/', (req: AuthRequest, res) => {
  const cfg = getRuntimeConfig(req.user!.id);
  // 不返回完整 api key，只返回掩码
  const masked = cfg.openaiApiKey
    ? cfg.openaiApiKey.slice(0, 8) + '...' + cfg.openaiApiKey.slice(-4)
    : '';
  res.json({
    openaiBaseUrl: cfg.openaiBaseUrl,
    openaiApiKeyHint: masked,
    hasApiKey: !!cfg.openaiApiKey,
    chatModel: cfg.chatModel,
    imageModel: cfg.imageModel,
  });
});

settingsRouter.put('/', (req: AuthRequest, res) => {
  const { openaiBaseUrl, openaiApiKey, chatModel, imageModel } = req.body;
  if (openaiBaseUrl !== undefined) setSetting(req.user!.id, 'openai_base_url', openaiBaseUrl);
  if (openaiApiKey !== undefined) setSetting(req.user!.id, 'openai_api_key', openaiApiKey);
  if (chatModel !== undefined) setSetting(req.user!.id, 'chat_model', chatModel);
  if (imageModel !== undefined) setSetting(req.user!.id, 'image_model', imageModel);
  res.json({ success: true });
});
