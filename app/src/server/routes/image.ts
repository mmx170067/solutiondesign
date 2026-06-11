import { Router } from 'express';
import OpenAI from 'openai';
import { v4 as uuid } from 'uuid';
import path from 'path';
import fs from 'fs';
import { db } from '../storage/database.js';
import { config } from '../config.js';
import { getRuntimeConfig } from '../config-runtime.js';
import { AuthRequest } from '../middleware/auth.js';
import type { GenerationProgress } from '@solutiondesign/shared';

export const imageRouter = Router();

const progressMap = new Map<string, GenerationProgress>();

function createImgClient(userId?: string) {
  const cfg = getRuntimeConfig(userId);
  return new OpenAI({ baseURL: cfg.openaiBaseUrl, apiKey: cfg.openaiApiKey });
}

// 定期清理过期批次（30分钟）
setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [id, p] of progressMap) {
    if (p.status === 'completed' && !p.results.length) {
      // keep only if has results
    }
  }
}, 5 * 60 * 1000);

imageRouter.post('/generate', async (req: AuthRequest, res) => {
  const { projectId, prompts } = req.body;
  if (!projectId || !prompts?.length) {
    return res.status(400).json({ error: 'projectId 和 prompts 必填' });
  }

  const batchId = uuid();
  const progress: GenerationProgress = {
    batchId, total: prompts.length, completed: 0,
    status: 'running', results: [],
  };
  progressMap.set(batchId, progress);

  // 异步执行
  const uid = req.user?.id;
  (async () => {
    const imgClient = createImgClient(uid);
    const imgCfg = getRuntimeConfig(uid);
    for (let i = 0; i < prompts.length; i++) {
      const p = prompts[i];
      const maxRetries = 2;
      let lastError = '';
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const result = await imgClient.images.generate({
            model: imgCfg.imageModel,
            prompt: p.prompt,
            n: 1,
            size: p.size || '1024x1024',
            quality: 'high',
            output_format: 'png',
            response_format: 'b64_json',
          });

          const assetId = uuid();
          const b64 = result.data[0]?.b64_json;

          if (b64) {
            // 保存到文件系统
            const assetDir = path.join(config.dataDir, 'projects', projectId, 'images');
            fs.mkdirSync(assetDir, { recursive: true });
            const fileName = `${assetId}.png`;
            fs.writeFileSync(path.join(assetDir, fileName), Buffer.from(b64, 'base64'));

            // 入库
            db.prepare(`INSERT INTO assets (id, projectId, type, title, prompt, filePath, metadata, createdAt)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
              .run(assetId, projectId, 'generated', p.nodeId || `image_${i}`, p.prompt,
                path.join('projects', projectId, 'images', fileName),
                JSON.stringify({ nodeId: p.nodeId, batchId, prompt: p.prompt, size: p.size, attempt }),
                Date.now());

            progress.results.push({ nodeId: p.nodeId || `image_${i}`, assetId });
          } else {
            lastError = '返回数据缺少 b64_json';
            continue;
          }
          break;
        } catch (e: any) {
          lastError = e.message;
          console.error(`[image/gen] Attempt ${attempt + 1}/${maxRetries + 1} failed for ${p.nodeId}:`, e.message);
          if (attempt < maxRetries) {
            await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
          }
        }
      }
      if (lastError && progress.results.filter(r => r.nodeId === p.nodeId).length === 0) {
        console.error(`[image/gen] All retries exhausted for ${p.nodeId}: ${lastError}`);
      }
      progress.completed = i + 1;
    }
    progress.status = 'completed';
  })();

  res.json({ batchId, total: prompts.length });
});

imageRouter.get('/batch/:batchId', (req: AuthRequest, res) => {
  const progress = progressMap.get(req.params.batchId);
  if (!progress) return res.status(404).json({ error: '批次不存在或已过期' });
  res.json(progress);
});

imageRouter.post('/direct', async (req: AuthRequest, res) => {
  const { prompt, size = '1024x1024' } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt 必填' });

  const cfg = getRuntimeConfig(req.user?.id);
  const imgClient = new OpenAI({ baseURL: cfg.openaiBaseUrl, apiKey: cfg.openaiApiKey });
  try {
    const result = await imgClient.images.generate({
      model: cfg.imageModel, prompt, n: 1, size,
      quality: 'high', output_format: 'png',
      response_format: 'b64_json',
    });
    res.json({ b64: result.data[0]?.b64_json });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 图生图：编辑/合成已有图片
imageRouter.post('/edit', async (req: AuthRequest, res) => {
  const { projectId, assetIds, prompt, size = '1024x1024' } = req.body;
  if (!projectId || !assetIds?.length || !prompt) {
    return res.status(400).json({ error: 'projectId, assetIds, prompt 必填' });
  }

  const uid = req.user?.id;
  const imgClient = createImgClient(uid);
  const imgCfg = getRuntimeConfig(uid);

  // 读取图片文件
  const asset = db.prepare('SELECT filePath FROM assets WHERE id = ? AND projectId = ?').get(assetIds[0], projectId) as any;
  if (!asset) return res.status(404).json({ error: `资源 ${assetIds[0]} 不存在` });
  const fullPath = path.join(config.dataDir, asset.filePath);
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: `文件 ${assetIds[0]} 不存在` });

  try {
    const buffer = await fs.promises.readFile(fullPath);
    const ext = path.extname(asset.filePath) || '.png';
    const file = new File([buffer], `image${ext}`, { type: `image/${ext.replace('.', '')}` });

    const result = await imgClient.images.edit({
      model: imgCfg.imageModel,
      image: files[0],
      prompt,
      n: 1,
      size,
      response_format: 'b64_json',
    });

    const b64 = result.data[0]?.b64_json;
    if (!b64) throw new Error('编辑结果缺少 b64_json');

    // 保存编辑结果
    const assetId = uuid();
    const assetDir = path.join(config.dataDir, 'projects', projectId, 'images');
    fs.mkdirSync(assetDir, { recursive: true });
    const fileName = `${assetId}.png`;
    fs.writeFileSync(path.join(assetDir, fileName), Buffer.from(b64, 'base64'));

    db.prepare(`INSERT INTO assets (id, projectId, type, title, prompt, filePath, metadata, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(assetId, projectId, 'edited', `edit_${assetIds[0]}`, prompt,
        path.join('projects', projectId, 'images', fileName),
        JSON.stringify({ sourceIds: assetIds, prompt, size }),
        Date.now());

    res.json({ assetId, b64 });
  } catch (e: any) {
    console.error('[image/edit] Error:', e);
    res.status(500).json({ error: `编辑失败: ${e.message}` });
  }
});

imageRouter.get('/assets/:projectId', (req: AuthRequest, res) => {
  const assets = db.prepare(
    'SELECT id, title, prompt, filePath, createdAt FROM assets WHERE projectId = ? AND type = ? ORDER BY createdAt DESC'
  ).all(req.params.projectId, 'generated');
  res.json({ assets });
});

imageRouter.get('/file/:assetId', (req: AuthRequest, res) => {
  const asset = db.prepare('SELECT filePath FROM assets WHERE id = ?').get(req.params.assetId) as any;
  if (!asset) return res.status(404).json({ error: '资源不存在' });
  const filePath = path.join(config.dataDir, asset.filePath);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: '文件不存在' });
  res.sendFile(filePath);
});

// 根据文档内容生成图片提示词
imageRouter.post('/generate-prompts', (req: AuthRequest, res) => {
  const { projectId } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const docRow = db.prepare('SELECT content FROM documents WHERE projectId = ?').get(projectId) as any;
  if (!docRow) return res.status(404).json({ error: '文档不存在' });

  const doc = JSON.parse(docRow.content);
  const prompts: { nodeId: string; prompt: string; size: string }[] = [];

  const walk = (nodes: any[], parentId?: string) => {
    for (const node of nodes) {
      const nodeId = node.id || parentId;
      // 如果节点有图片提示词配置
      if (node.renderHints?.imagePrompt) {
        prompts.push({
          nodeId, prompt: node.renderHints.imagePrompt, size: node.renderHints.imageSize || '1024x1024',
        });
      } else if (node.contentBlocks?.length > 0) {
        // 从内容自动构建
        const textContent = node.contentBlocks
          .filter((b: any) => b.type === 'paragraph' || b.type === 'bullets')
          .slice(0, 3)
          .map((b: any) => b.text || b.items?.join(', ') || '')
          .filter(Boolean)
          .join(' ');

        if (textContent) {
          prompts.push({
            nodeId,
            prompt: `Professional technical illustration: ${textContent.slice(0, 200)}. Clean design, modern style, technology concept, blue color scheme, no text, diagram style, 4k quality.`,
            size: '1024x1024',
          });
        }
      }
      if (node.children?.length) walk(node.children, nodeId);
    }
  };
  walk(doc.structure || []);

  res.json({ prompts, total: prompts.length });
});
