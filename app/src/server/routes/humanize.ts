import { Router } from 'express';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { humanizeContent, humanizePreview } from '../humanizer/humanizer.js';

export const humanizeRouter = Router();

// 全局去AI化开关
const humanizeEnabled: Record<string, boolean> = {};

humanizeRouter.post('/toggle', (req: AuthRequest, res) => {
  const { enabled } = req.body;
  humanizeEnabled[req.user!.id] = enabled !== false;
  res.json({ enabled: humanizeEnabled[req.user!.id] });
});

humanizeRouter.get('/status', (req: AuthRequest, res) => {
  res.json({
    enabled: humanizeEnabled[req.user!.id] !== false,
    forbiddenZhCount: 25,
    forbiddenEnCount: 18,
    replacementPairs: 12,
  });
});

// 预览去AI化效果
humanizeRouter.post('/preview', (req: AuthRequest, res) => {
  const { projectId, language } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const docRow = db.prepare('SELECT content FROM documents WHERE projectId = ?').get(projectId) as any;
  if (!docRow) return res.status(404).json({ error: '文档不存在' });

  const doc = JSON.parse(docRow.content);
  const preview = humanizePreview(doc, language || 'zh');
  res.json(preview);
});

// 对文档执行去AI化
humanizeRouter.post('/apply', (req: AuthRequest, res) => {
  const { projectId, language } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const docRow = db.prepare('SELECT content FROM documents WHERE projectId = ?').get(projectId) as any;
  if (!docRow) return res.status(404).json({ error: '文档不存在' });

  const doc = JSON.parse(docRow.content);
  const humanized = humanizeContent(doc, language || 'zh');

  db.prepare('UPDATE documents SET content = ?, version = version + 1, updatedAt = ? WHERE projectId = ?')
    .run(JSON.stringify(humanized), Date.now(), projectId);

  res.json({ success: true, message: '去AI化完成' });
});
