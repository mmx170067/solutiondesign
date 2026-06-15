import { Router } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { getRuntimeConfig, setSetting } from '../config-runtime.js';

export const settingsRouter = Router();

settingsRouter.get('/', (req: AuthRequest, res) => {
  const cfg = getRuntimeConfig(req.user!.id);
  const masked = cfg.openaiApiKey
    ? cfg.openaiApiKey.slice(0, 8) + '...' + cfg.openaiApiKey.slice(-4)
    : '';
  const imgMasked = cfg.imageApiKey
    ? cfg.imageApiKey.slice(0, 8) + '...' + cfg.imageApiKey.slice(-4)
    : '';
  const efMasked = cfg.editableFileApiKey
    ? cfg.editableFileApiKey.slice(0, 8) + '...' + cfg.editableFileApiKey.slice(-4)
    : '';
  res.json({
    openaiBaseUrl: cfg.openaiBaseUrl,
    openaiApiKeyHint: masked,
    hasApiKey: !!cfg.openaiApiKey,
    chatModel: cfg.chatModel,
    maxTokens: cfg.maxTokens,
    contextWindow: cfg.contextWindow,
    enableWebSearch: cfg.enableWebSearch,
    template: cfg.template,
    imageProvider: cfg.imageProvider,
    imageBaseUrl: cfg.imageBaseUrl,
    imageApiKeyHint: imgMasked,
    hasImageApiKey: !!cfg.imageApiKey,
    imageModel: cfg.imageModel,
    imageSize: cfg.imageSize,
    imageQuality: cfg.imageQuality,
    imageResolution: cfg.imageResolution,
    imageAspectRatio: cfg.imageAspectRatio,
    editableFileBaseUrl: cfg.editableFileBaseUrl,
    editableFileApiKeyHint: efMasked,
    hasEditableFileApiKey: !!cfg.editableFileApiKey,
  });
});

settingsRouter.put('/', (req: AuthRequest, res) => {
  const { openaiBaseUrl, openaiApiKey, chatModel, maxTokens, contextWindow, enableWebSearch, template, imageProvider, imageBaseUrl, imageApiKey, imageModel, imageSize, imageQuality, imageResolution, imageAspectRatio, editableFileBaseUrl, editableFileApiKey } = req.body;
  if (openaiBaseUrl !== undefined) setSetting(req.user!.id, 'openai_base_url', openaiBaseUrl);
  if (openaiApiKey !== undefined) setSetting(req.user!.id, 'openai_api_key', openaiApiKey);
  if (chatModel !== undefined) setSetting(req.user!.id, 'chat_model', chatModel);
  if (maxTokens !== undefined) setSetting(req.user!.id, 'max_tokens', String(maxTokens));
  if (contextWindow !== undefined) setSetting(req.user!.id, 'context_window', String(contextWindow));
  if (enableWebSearch !== undefined) setSetting(req.user!.id, 'enable_web_search', String(enableWebSearch));
  if (template !== undefined) setSetting(req.user!.id, 'template', String(template));
  if (imageProvider !== undefined) setSetting(req.user!.id, 'image_provider', imageProvider);
  if (imageBaseUrl !== undefined) setSetting(req.user!.id, 'image_base_url', imageBaseUrl);
  if (imageApiKey !== undefined) setSetting(req.user!.id, 'image_api_key', imageApiKey);
  if (imageModel !== undefined) setSetting(req.user!.id, 'image_model', imageModel);
  if (imageSize !== undefined) setSetting(req.user!.id, 'image_size', imageSize);
  if (imageQuality !== undefined) setSetting(req.user!.id, 'image_quality', String(imageQuality));
  if (imageResolution !== undefined) setSetting(req.user!.id, 'image_resolution', imageResolution);
  if (imageAspectRatio !== undefined) setSetting(req.user!.id, 'image_aspect_ratio', imageAspectRatio);
  if (req.body.editableFileBaseUrl !== undefined) setSetting(req.user!.id, 'editable_file_base_url', req.body.editableFileBaseUrl);
  if (req.body.editableFileApiKey !== undefined) setSetting(req.user!.id, 'editable_file_api_key', req.body.editableFileApiKey);
  res.json({ success: true });
});

// 查询 LLM 可用模型列表
async function tryFetchModels(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<string[] | null> {
  const resp = await fetch(url, { headers, signal });
  if (!resp.ok) return null;
  const data = await resp.json();
  if (data.data && Array.isArray(data.data)) return data.data.map((m: any) => m.id).filter(Boolean);
  if (data.models && Array.isArray(data.models)) return data.models.map((m: any) => m.name?.replace(/^models\//, '')).filter(Boolean);
  if (Array.isArray(data)) return data.map((m: any) => m.id || m.name?.replace(/^models\//, '')).filter(Boolean);
  if (data.object === 'list' && data.data) return data.data.map((m: any) => m.id).filter(Boolean);
  return [];
}

settingsRouter.get('/models', async (req: AuthRequest, res) => {
  try {
    const cfg = getRuntimeConfig(req.user!.id);
    const baseUrl = cfg.openaiBaseUrl.replace(/\/$/, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.openaiApiKey) headers['Authorization'] = `Bearer ${cfg.openaiApiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const signal = controller.signal;

    const url1 = `${baseUrl}/models`;
    console.log(`[LLM models] 尝试: ${url1}`);
    let models = await tryFetchModels(url1, headers, signal);
    if (models === null) {
      const stripped = baseUrl.replace(/\/v1\/?$/, '');
      if (stripped !== baseUrl) {
        const url2 = `${stripped}/models`;
        console.log(`[LLM models] 降级: ${url2}`);
        models = await tryFetchModels(url2, headers, signal);
      }
    }

    clearTimeout(timeout);

    if (models === null) {
      return res.status(502).json({ error: `模型列表查询失败: API 未提供 /models 端点，请手动输入模型名称` });
    }
    console.log(`[LLM models] 成功: ${models.length} 个模型`);
    res.json({ models });
  } catch (e: any) {
    if (e.name === 'AbortError') {
      return res.status(504).json({ error: '查询超时（10秒），请检查 API Base URL 是否正确' });
    }
    console.error(`[LLM models] 异常:`, e.message);
    res.status(502).json({ error: `模型列表查询失败: ${e.message}` });
  }
});
