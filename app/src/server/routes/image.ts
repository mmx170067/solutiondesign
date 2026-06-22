import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { getRuntimeConfig, setSetting } from '../config-runtime.js';
import { generateImage, editImage, analyzeReferenceImage } from '../pipeline/image-gen.js';
import { DEFAULT_TEMPLATES } from '../../resources/masters/default-templates.js';

export const imageRouter = Router();

const imagesDir = path.join(config.dataDir, 'uploads', 'images');

function sanitizePathSegment(segment: string): string {
  return segment.replace(/\.\./g, '').replace(/[/\\]/g, '');
}

function isPathSafe(resolvedPath: string, baseDir: string): boolean {
  const normalizedBase = path.resolve(baseDir) + path.sep;
  const normalizedTarget = path.resolve(resolvedPath);
  return normalizedTarget.startsWith(normalizedBase);
}

// 保存 base64 图片到文件系统，返回相对路径
function saveImage(base64: string, documentId: string, slideIndex: number, elementIndex: number | null): string {
  const safeDocId = sanitizePathSegment(documentId);
  if (!safeDocId) throw new Error('无效的 documentId');
  const docDir = path.join(imagesDir, safeDocId);
  if (!isPathSafe(docDir, imagesDir)) throw new Error('路径不合法');
  fs.mkdirSync(docDir, { recursive: true });
  const timestamp = Date.now();
  const suffix = elementIndex !== null ? `el${elementIndex}` : 'full';
  const filename = `${slideIndex}_${suffix}_${timestamp}.png`;
  const filePath = path.join(docDir, filename);
  const buffer = Buffer.from(base64, 'base64');
  fs.writeFileSync(filePath, buffer);
  return `${safeDocId}/${filename}`;
}

// 通过相对路径读取图片，返回 base64
function loadImage(relativePath: string): string {
  const fullPath = path.join(imagesDir, relativePath);
  if (!isPathSafe(fullPath, imagesDir)) return '';
  if (!fs.existsSync(fullPath)) return '';
  return fs.readFileSync(fullPath).toString('base64');
}

// 文生图
imageRouter.post('/generate', async (req: AuthRequest, res) => {
  try {
    const { prompt, negativePrompt, size, quality, style } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt 必填' });

    const result = await generateImage({ prompt, negativePrompt, size, quality, style }, req.user?.id);
    res.json(result);
  } catch (e: any) {
    console.error('[image/generate] Error:', e);
    res.status(500).json({ error: `图片生成失败: ${e.message}` });
  }
});

// 图生图
imageRouter.post('/edit', async (req: AuthRequest, res) => {
  try {
    const { imageBase64, prompt, maskBase64, size } = req.body;
    if (!imageBase64 || !prompt) return res.status(400).json({ error: 'imageBase64 和 prompt 必填' });

    const result = await editImage({ imageBase64, prompt, maskBase64, size }, req.user?.id);
    res.json(result);
  } catch (e: any) {
    console.error('[image/edit] Error:', e);

    // Fallback: 降级为文生图
    if (e.status === 404 || e.status === 400) {
      try {
        const result = await generateImage({ prompt: req.body.prompt, size: req.body.size }, req.user?.id);
        return res.json({ ...result, fallback: true });
      } catch (fallbackErr: any) {
        return res.status(500).json({ error: `图片编辑失败(降级也失败): ${fallbackErr.message}` });
      }
    }

    res.status(500).json({ error: `图片编辑失败: ${e.message}` });
  }
});

// 分析参考图（母版提取）
imageRouter.post('/analyze', async (req: AuthRequest, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) return res.status(400).json({ error: 'imageBase64 必填' });

    const params = await analyzeReferenceImage(imageBase64, req.user?.id);
    res.json({ params });
  } catch (e: any) {
    console.error('[image/analyze] Error:', e);
    res.status(500).json({ error: `图片分析失败: ${e.message}` });
  }
});

// 保存生成的图片
imageRouter.post('/save', (req: AuthRequest, res) => {
  try {
    const { documentId, slideIndex, elementIndex, imageBase64, prompt, revisedPrompt, params } = req.body;
    if (!documentId || slideIndex === undefined || !imageBase64) {
      return res.status(400).json({ error: 'documentId, slideIndex, imageBase64 必填' });
    }
    const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(documentId) as any;
    if (!doc) return res.status(404).json({ error: '文档不存在' });
    const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
    if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });

    const relativePath = saveImage(imageBase64, documentId, slideIndex, elementIndex ?? null);
    const id = uuid();
    db.prepare(`
      INSERT INTO generated_images (id, documentId, slideIndex, elementIndex, imagePath, prompt, revisedPrompt, params, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, documentId, slideIndex, elementIndex ?? null, relativePath, prompt || '', revisedPrompt || '', JSON.stringify(params || {}), Date.now());

    res.json({ id, imagePath: relativePath });
  } catch (e: any) {
    console.error('[image/save] Error:', e);
    res.status(500).json({ error: `保存失败: ${e.message}` });
  }
});

// 获取文档的已生成图片列表
imageRouter.get('/list/:documentId', (req: AuthRequest, res) => {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(req.params.documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });

  const rows = db.prepare(`
    SELECT id, slideIndex, elementIndex, imagePath, prompt, revisedPrompt, params, createdAt
    FROM generated_images WHERE documentId = ? ORDER BY slideIndex ASC, createdAt ASC
  `).all(req.params.documentId) as any[];

  const images = rows.map(r => ({
    ...r,
    imageBase64: loadImage(r.imagePath),
    params: JSON.parse(r.params || '{}'),
  }));

  res.json({ images });
});

// 获取单个已生成图片（通过 imagePath）
imageRouter.get('/file/:documentId/:filename', (req: AuthRequest, res) => {
  const { documentId, filename } = req.params;
  const safeDocId = sanitizePathSegment(documentId);
  const safeFilename = sanitizePathSegment(filename);
  if (!safeDocId || !safeFilename) return res.status(400).json({ error: '无效的路径参数' });
  const relativePath = `${safeDocId}/${safeFilename}`;
  const fullPath = path.join(imagesDir, relativePath);
  if (!isPathSafe(fullPath, imagesDir)) return res.status(403).json({ error: '路径不合法' });
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: '图片不存在' });
  res.setHeader('Content-Type', 'image/png');
  res.sendFile(fullPath);
});

// ======== 母版管理 ========

const DEFAULT_MASTER_PARAMS = {
  colorScheme: {
    background: '#FFFFFF',
    textColor: '#333333',
    headingColor: '#111111',
    accentColor: '#2563EB',
    secondaryColor: '#6B7280',
  },
  typography: {
    headingFont: 'sans-serif',
    bodyFont: 'sans-serif',
    headingSize: '32px',
    bodySize: '16px',
  },
  layout: {
    alignment: 'left',
    margins: '40px',
    contentStyle: 'standard',
  },
  visualStyle: {
    style: 'clean',
    cornerRadius: '0',
    shadow: 'none',
  },
};

// 获取内置模板列表
imageRouter.get('/templates', (_req: AuthRequest, res) => {
  res.json({ templates: DEFAULT_TEMPLATES });
});

// 克隆内置模板到项目母版
imageRouter.post('/masters/:projectId/clone', (req: AuthRequest, res) => {
  try {
    const { templateId, name } = req.body;
    if (!templateId) return res.status(400).json({ error: 'templateId 必填' });

    const project = db.prepare('SELECT id FROM projects WHERE id = ? AND ownerId = ?').get(req.params.projectId, req.user!.id) as any;
    if (!project) return res.status(404).json({ error: '项目不存在' });

    const template = DEFAULT_TEMPLATES.find(t => t.id === templateId);
    if (!template) return res.status(404).json({ error: '模板不存在' });

    const id = uuid();
    const now = Date.now();
    db.prepare(`
      INSERT INTO slide_masters (id, projectId, name, referenceImage, extractedParams, isDefault, createdAt)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(id, req.params.projectId, name || template.name, null, JSON.stringify(template.params), now);

    res.json({ id, name: name || template.name, extractedParams: template.params });
  } catch (e: any) {
    console.error('[image/masters/clone] Error:', e);
    res.status(500).json({ error: `克隆母版失败: ${e.message}` });
  }
});

// 更新母版名称或参数
imageRouter.put('/masters/:masterId', (req: AuthRequest, res) => {
  try {
    const master = db.prepare(`
      SELECT sm.* FROM slide_masters sm
      JOIN projects p ON p.id = sm.projectId
      WHERE sm.id = ? AND p.ownerId = ?
    `).get(req.params.masterId, req.user!.id) as any;
    if (!master) return res.status(404).json({ error: '母版不存在' });

    const { name, extractedParams } = req.body;
    if (name !== undefined) {
      db.prepare('UPDATE slide_masters SET name = ? WHERE id = ?').run(name, req.params.masterId);
    }
    if (extractedParams !== undefined) {
      db.prepare('UPDATE slide_masters SET extractedParams = ? WHERE id = ?').run(JSON.stringify(extractedParams), req.params.masterId);
    }
    res.json({ success: true });
  } catch (e: any) {
    console.error('[image/masters/update] Error:', e);
    res.status(500).json({ error: `更新母版失败: ${e.message}` });
  }
});

// 获取项目母版
imageRouter.get('/masters/:projectId', (req: AuthRequest, res) => {
  let rows = db.prepare(
    'SELECT id, projectId, name, referenceImage, extractedParams, isDefault, createdAt FROM slide_masters WHERE projectId = ? ORDER BY createdAt DESC'
  ).all(req.params.projectId) as any[];

  // 无母版时自动创建默认母版
  if (rows.length === 0) {
    const project = db.prepare('SELECT id FROM projects WHERE id = ? AND ownerId = ?').get(req.params.projectId, req.user!.id) as any;
    if (project) {
      const id = uuid();
      const now = Date.now();
      db.prepare(`
        INSERT INTO slide_masters (id, projectId, name, referenceImage, extractedParams, isDefault, createdAt)
        VALUES (?, ?, ?, ?, ?, 1, ?)
      `).run(id, req.params.projectId, '默认母版', null, JSON.stringify(DEFAULT_MASTER_PARAMS), now);
      rows = [{ id, projectId: req.params.projectId, name: '默认母版', referenceImage: null, extractedParams: JSON.stringify(DEFAULT_MASTER_PARAMS), isDefault: 1, createdAt: now }];
    }
  }

  const masters = rows.map(r => ({
    ...r,
    extractedParams: JSON.parse(r.extractedParams || '{}'),
  }));

  res.json({ masters });
});

// 创建/更新母版
imageRouter.post('/masters/:projectId', (req: AuthRequest, res) => {
  try {
    const { name, referenceImage, extractedParams } = req.body;
    if (!extractedParams) return res.status(400).json({ error: 'extractedParams 必填' });

    const project = db.prepare('SELECT id FROM projects WHERE id = ? AND ownerId = ?').get(req.params.projectId, req.user!.id) as any;
    if (!project) return res.status(404).json({ error: '项目不存在' });

    const id = uuid();
    const now = Date.now();
    db.prepare(`
      INSERT INTO slide_masters (id, projectId, name, referenceImage, extractedParams, createdAt)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, req.params.projectId, name || '默认母版', referenceImage || null, JSON.stringify(extractedParams), now);

    res.json({ id, name: name || '默认母版' });
  } catch (e: any) {
    console.error('[image/masters] Error:', e);
    res.status(500).json({ error: `保存母版失败: ${e.message}` });
  }
});

// 删除母版
imageRouter.delete('/masters/:masterId', (req: AuthRequest, res) => {
  const master = db.prepare('SELECT sm.id, sm.isDefault, sm.projectId FROM slide_masters sm WHERE sm.id = ?').get(req.params.masterId) as any;
  if (!master) return res.status(404).json({ error: '母版不存在' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(master.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  if (master.isDefault) return res.status(400).json({ error: '默认母版不可删除' });
  db.prepare('DELETE FROM slide_masters WHERE id = ?').run(req.params.masterId);
  res.json({ success: true });
});

// 删除生成的图片
imageRouter.delete('/:imageId', (req: AuthRequest, res) => {
  const img = db.prepare('SELECT gi.*, pd.projectId FROM generated_images gi JOIN project_documents pd ON pd.id = gi.documentId WHERE gi.id = ?').get(req.params.imageId) as any;
  if (!img) return res.status(404).json({ error: '图片不存在' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(img.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const filePath = path.join(imagesDir, img.imagePath);
  try { fs.unlinkSync(filePath); } catch {}
  db.prepare('DELETE FROM generated_images WHERE id = ?').run(req.params.imageId);
  res.json({ success: true });
});

// 清空文档所有生成的图片
imageRouter.delete('/all/:documentId', (req: AuthRequest, res) => {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(req.params.documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const images = db.prepare('SELECT imagePath FROM generated_images WHERE documentId = ?').all(req.params.documentId) as any[];
  for (const img of images) {
    const fullPath = path.join(imagesDir, img.imagePath);
    if (isPathSafe(fullPath, imagesDir)) { try { fs.unlinkSync(fullPath); } catch {} }
  }
  db.prepare('DELETE FROM generated_images WHERE documentId = ?').run(req.params.documentId);
  res.json({ success: true, deleted: images.length });
});

// 查询可用模型列表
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

imageRouter.get('/models', async (req: AuthRequest, res) => {
  try {
    const cfg = getRuntimeConfig(req.user!.id);
    const baseUrl = cfg.imageBaseUrl.replace(/\/$/, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.imageApiKey) headers['Authorization'] = `Bearer ${cfg.imageApiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const signal = controller.signal;

    // 尝试带 /v1 路径
    const url1 = `${baseUrl}/models`;
    console.log(`[Image models] 尝试: ${url1}`);
    let models = await tryFetchModels(url1, headers, signal);
    if (models === null) {
      // 若 404，尝试去掉 /v1 前缀
      const stripped = baseUrl.replace(/\/v1\/?$/, '');
      if (stripped !== baseUrl) {
        const url2 = `${stripped}/models`;
        console.log(`[Image models] 降级: ${url2}`);
        models = await tryFetchModels(url2, headers, signal);
      }
    }

    clearTimeout(timeout);

    if (models === null) {
      return res.status(502).json({ error: `模型列表查询失败: API 未提供 /models 端点，请手动输入模型名称` });
    }
    console.log(`[Image models] 成功: ${models.length} 个模型`);
    res.json({ models });
  } catch (e: any) {
    if (e.name === 'AbortError') {
      return res.status(504).json({ error: '查询超时（10秒），请检查 API Base URL 是否正确' });
    }
    console.error(`[Image models] 异常:`, e.message);
    res.status(502).json({ error: `模型列表查询失败: ${e.message}` });
  }
});

// ======== 图片 API 设置 ========

imageRouter.get('/settings', (req: AuthRequest, res) => {
  const cfg = getRuntimeConfig(req.user!.id);
  const masked = cfg.imageApiKey
    ? cfg.imageApiKey.slice(0, 8) + '...' + cfg.imageApiKey.slice(-4)
    : '';
  const efMasked = cfg.editableFileApiKey
    ? cfg.editableFileApiKey.slice(0, 8) + '...' + cfg.editableFileApiKey.slice(-4)
    : '';
  res.json({
    imageProvider: cfg.imageProvider,
    imageBaseUrl: cfg.imageBaseUrl,
    imageApiKeyHint: masked,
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

imageRouter.put('/settings', (req: AuthRequest, res) => {
  const { imageProvider, imageBaseUrl, imageApiKey, imageModel, imageSize, imageQuality, imageResolution, imageAspectRatio, editableFileBaseUrl, editableFileApiKey } = req.body;
  if (imageProvider !== undefined) {
    if (!['openai', 'gemini'].includes(imageProvider)) return res.status(400).json({ error: 'imageProvider 必须为 openai 或 gemini' });
    setSetting(req.user!.id, 'image_provider', imageProvider);
  }
  if (imageBaseUrl !== undefined) setSetting(req.user!.id, 'image_base_url', imageBaseUrl);
  if (imageApiKey !== undefined) setSetting(req.user!.id, 'image_api_key', imageApiKey);
  if (imageModel !== undefined) setSetting(req.user!.id, 'image_model', imageModel);
  if (imageSize !== undefined) setSetting(req.user!.id, 'image_size', imageSize);
  if (imageQuality !== undefined) {
    if (!['standard', 'hd'].includes(imageQuality)) return res.status(400).json({ error: 'imageQuality 必须为 standard 或 hd' });
    setSetting(req.user!.id, 'image_quality', imageQuality);
  }
  if (imageResolution !== undefined) setSetting(req.user!.id, 'image_resolution', imageResolution);
  if (imageAspectRatio !== undefined) setSetting(req.user!.id, 'image_aspect_ratio', imageAspectRatio);
  if (editableFileBaseUrl !== undefined) setSetting(req.user!.id, 'editable_file_base_url', editableFileBaseUrl);
  if (editableFileApiKey !== undefined) setSetting(req.user!.id, 'editable_file_api_key', editableFileApiKey);
  res.json({ success: true });
});
