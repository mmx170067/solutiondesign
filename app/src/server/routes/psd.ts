import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { createPsdTask, pollPsdTask } from '../pipeline/psd-gen.js';

export const psdRouter = Router();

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

// 创建 PSD 任务
psdRouter.post('/generate', async (req: AuthRequest, res) => {
  try {
    const { documentId, slideIndex, prompt, imageIds } = req.body;
    if (!documentId || slideIndex === undefined) {
      return res.status(400).json({ error: 'documentId, slideIndex 必填' });
    }
    if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

    let base64Images: string[] = [];

    if (imageIds && Array.isArray(imageIds) && imageIds.length > 0) {
      const placeholders = imageIds.map(() => '?').join(',');
      const rows = db.prepare(
        `SELECT imagePath FROM generated_images WHERE id IN (${placeholders}) AND documentId = ?`
      ).all(...imageIds, documentId) as any[];
      for (const row of rows) {
        const b64 = loadImageBase64(row.imagePath);
        if (b64) base64Images.push(b64);
      }
    } else {
      const rows = db.prepare(
        'SELECT imagePath FROM generated_images WHERE documentId = ? AND slideIndex = ? ORDER BY createdAt ASC'
      ).all(documentId, slideIndex) as any[];
      for (const row of rows) {
        const b64 = loadImageBase64(row.imagePath);
        if (b64) base64Images.push(b64);
      }
    }

    if (base64Images.length === 0) {
      return res.status(400).json({ error: '没有可用的已生成图片，请先生成图片' });
    }

    const result = await createPsdTask({
      prompt: prompt || '按原图位置拆分海报元素并合成可编辑 PSD',
      base64Images,
    }, req.user?.id);

    const taskId = result.taskId || result.id;
    const now = Date.now();
    db.prepare(`
      INSERT INTO psd_tasks (id, documentId, slideIndex, status, createdAt, updatedAt, rawResult)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(taskId, documentId, slideIndex, result.status || 'queued', now, now, JSON.stringify(result));

    res.json({ taskId, status: result.status || 'queued', kind: result.kind });
  } catch (e: any) {
    console.error('[psd/generate] Error:', e);
    res.status(500).json({ error: `PSD 生成失败: ${e.message}` });
  }
});

// 轮询 PSD 任务状态
psdRouter.get('/status/:taskId', async (req: AuthRequest, res) => {
  try {
    const { taskId } = req.params;
    const task = await pollPsdTask(taskId, req.user?.id);

    const now = Date.now();
    db.prepare(`
      UPDATE psd_tasks SET status = ?, updatedAt = ?, rawResult = ? WHERE id = ?
    `).run(task.status || 'unknown', now, JSON.stringify(task), taskId);

    res.json({
      taskId,
      status: task.status,
      kind: task.kind,
      error: task.error,
      primaryUrl: task.result?.primary_url || null,
      zipUrl: task.result?.zip_url || null,
    });
  } catch (e: any) {
    console.error('[psd/status] Error:', e);
    res.status(500).json({ error: `查询失败: ${e.message}` });
  }
});

// 获取 PSD 任务历史
psdRouter.get('/history/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const rows = db.prepare(
    'SELECT * FROM psd_tasks WHERE documentId = ? ORDER BY createdAt DESC LIMIT 10'
  ).all(req.params.documentId) as any[];

  res.json({
    tasks: rows.map(r => ({
      ...r,
      rawResult: (() => { try { return JSON.parse(r.rawResult || '{}'); } catch { return {}; } })(),
    })),
  });
});
