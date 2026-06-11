import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { config } from '../config.js';
import { AuthRequest } from '../middleware/auth.js';
import { renderPpt } from '../renderers/ppt-renderer.js';
import { renderWord } from '../renderers/word-renderer.js';
import { renderExcel } from '../renderers/excel-renderer.js';
import { humanizeContent } from '../humanizer/humanizer.js';

export const renderRouter = Router();

renderRouter.post('/export', async (req: AuthRequest, res) => {
  const { projectId, formats = ['pptx', 'docx', 'xlsx'] } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ? AND ownerId = ?')
    .get(projectId, req.user!.id) as any;
  const docRow = db.prepare('SELECT * FROM documents WHERE projectId = ?')
    .get(projectId) as any;
  if (!projectRow) return res.status(404).json({ error: '项目不存在' });
  if (!docRow) return res.status(404).json({ error: '项目无文档内容' });

  const document = JSON.parse(docRow.content);
  const profile = JSON.parse(projectRow.profile);
  const stylePack = projectRow.stylePack ? JSON.parse(projectRow.stylePack) : null;
  const language = profile?.language || 'zh';

  const humanized = humanizeContent(document, language);

  const batchId = uuid();
  const exportDir = path.join(config.dataDir, 'projects', projectId, 'exports', batchId);
  fs.mkdirSync(exportDir, { recursive: true });

  const name = (humanized.meta?.title || '方案文档').replace(/[/\\?%*:|"<>]/g, '_');

  const files: { format: string; filename: string; size?: number }[] = [];

  try {
    if (formats.includes('pptx')) {
      const out = path.join(exportDir, `${name}.pptx`);
      await renderPpt(humanized, stylePack, null, out, language);
      const stat = fs.statSync(out);
      files.push({ format: 'pptx', filename: `${name}.pptx`, size: stat.size });
    }
    if (formats.includes('docx')) {
      const out = path.join(exportDir, `${name}.docx`);
      await renderWord(humanized, stylePack, null, out, language);
      const stat = fs.statSync(out);
      files.push({ format: 'docx', filename: `${name}.docx`, size: stat.size });
    }
    if (formats.includes('xlsx')) {
      const out = path.join(exportDir, `${name}.xlsx`);
      await renderExcel(humanized, stylePack, null, out, language);
      const stat = fs.statSync(out);
      files.push({ format: 'xlsx', filename: `${name}.xlsx`, size: stat.size });
    }

    res.json({ batchId, files });
  } catch (e: any) {
    console.error('[render/export] Error:', e);
    res.status(500).json({ error: `渲染失败: ${e.message}` });
  }
});

renderRouter.get('/download/:projectId/:batchId/:filename', (req: AuthRequest, res) => {
  const { projectId, batchId, filename } = req.params;
  const filePath = path.join(config.dataDir, 'projects', projectId, 'exports', batchId, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: '文件不存在或已过期' });
  }
  res.download(filePath, filename);
});

renderRouter.get('/batch/:projectId/:batchId', (req: AuthRequest, res) => {
  const { projectId, batchId } = req.params;
  const dir = path.join(config.dataDir, 'projects', projectId, 'exports', batchId);

  if (!fs.existsSync(dir)) {
    return res.status(404).json({ error: '导出批次不存在' });
  }

  const files = fs.readdirSync(dir).map(f => {
    const stat = fs.statSync(path.join(dir, f));
    return { filename: f, size: stat.size, createdAt: stat.birthtime };
  });

  res.json({ batchId, files });
});
