import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { createPptTask, pollPptTask } from '../pipeline/ppt-gen.js';

export const pptRouter = Router();

const imagesDir = path.join(config.dataDir, 'uploads', 'images');

function checkDocOwnership(documentId: string, userId: string): boolean {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return false;
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  return project?.ownerId === userId;
}

function loadImageBase64(relativePath: string): string | null {
  const fullPath = path.join(imagesDir, relativePath);
  const normalizedBase = path.resolve(imagesDir) + path.sep;
  if (!path.resolve(fullPath).startsWith(normalizedBase)) return null;
  if (!fs.existsSync(fullPath)) return null;
  const buf = fs.readFileSync(fullPath);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

function buildSlidePrompt(slide: any): string {
  const parts: string[] = [];
  parts.push(`标题：${slide.title || ''}`);
  if (slide.subtitle) parts.push(`副标题：${slide.subtitle}`);
  parts.push(`布局：${slide.layout || 'title_content'}`);

  const elements = slide.elements || [];
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const prefix = `元素${i + 1}（${el.type}）`;
    if (el.content) parts.push(`${prefix}：${el.content}`);
    if (el.items?.length) parts.push(`${prefix}列表：${el.items.join('、')}`);
    if (el.headers?.length) {
      const rows = (el.rows || []).map((r: string[]) => r.join('|')).join('；');
      parts.push(`${prefix}表格：${el.headers.join('|')} / ${rows}`);
    }
    if (el.imagePrompt) parts.push(`${prefix}配图位置：${el.imagePrompt}`);
  }

  return parts.join('\n');
}

// 创建 PPT 任务（单页）
pptRouter.post('/generate', async (req: AuthRequest, res) => {
  try {
    const { documentId, slideIndex, slide, prompt, includeImages } = req.body;
    if (!documentId || slideIndex === undefined || !slide) {
      return res.status(400).json({ error: 'documentId, slideIndex, slide 必填' });
    }
    if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

    // 构建 prompt
    const slideDesc = buildSlidePrompt(slide);
    const finalPrompt = prompt
      ? `${prompt}\n\n${slideDesc}`
      : `制作一页幻灯片。\n\n${slideDesc}`;

    // 收集图片
    let base64Images: string[] = [];
    if (includeImages !== false) {
      const rows = db.prepare(
        'SELECT imagePath FROM generated_images WHERE documentId = ? AND slideIndex = ? ORDER BY createdAt ASC'
      ).all(documentId, slideIndex) as any[];
      for (const row of rows) {
        const b64 = loadImageBase64(row.imagePath);
        if (b64) base64Images.push(b64);
      }
    }

    const result = await createPptTask({ prompt: finalPrompt, base64Images: base64Images.length > 0 ? base64Images : undefined }, req.user?.id);

    const taskId = result.taskId || result.id;
    const now = Date.now();
    db.prepare(`
      INSERT INTO ppt_tasks (id, documentId, slideIndex, status, createdAt, updatedAt, rawResult)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(taskId, documentId, slideIndex, result.status || 'queued', now, now, JSON.stringify(result));

    res.json({ taskId, status: result.status || 'queued', kind: result.kind });
  } catch (e: any) {
    console.error('[ppt/generate] Error:', e);
    res.status(500).json({ error: `PPT 生成失败: ${e.message}` });
  }
});

// 轮询 PPT 任务状态
pptRouter.get('/status/:taskId', async (req: AuthRequest, res) => {
  try {
    const { taskId } = req.params;
    const task = await pollPptTask(taskId, req.user?.id);

    const now = Date.now();
    db.prepare(
      'UPDATE ppt_tasks SET status = ?, updatedAt = ?, rawResult = ? WHERE id = ?'
    ).run(task.status || 'unknown', now, JSON.stringify(task), taskId);

    res.json({
      taskId,
      status: task.status,
      kind: task.kind,
      error: task.error,
      primaryUrl: task.result?.primary_url || null,
      zipUrl: task.result?.zip_url || null,
    });
  } catch (e: any) {
    console.error('[ppt/status] Error:', e);
    res.status(500).json({ error: `查询失败: ${e.message}` });
  }
});

// 获取 PPT 任务历史
pptRouter.get('/history/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const rows = db.prepare(
    'SELECT * FROM ppt_tasks WHERE documentId = ? ORDER BY createdAt DESC LIMIT 10'
  ).all(req.params.documentId) as any[];

  res.json({
    tasks: rows.map(r => ({
      ...r,
      rawResult: (() => { try { return JSON.parse(r.rawResult || '{}'); } catch { return {}; } })(),
    })),
  });
});
