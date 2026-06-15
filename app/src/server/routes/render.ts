import { Router } from 'express';
import { db, STAGES } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';
import { renderMd, renderMdMultiDocument } from '../renderers/md-renderer.js';

export const renderRouter = Router();

// 导出单个文档的所有阶段为 Markdown
renderRouter.get('/md/:documentId', (req: AuthRequest, res) => {
  const { documentId } = req.params;
  const nodeIds = req.query.nodeIds ? (req.query.nodeIds as string).split(',') : undefined;

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const outputs: Record<string, any> = {};
  for (const stage of STAGES.filter(s => s !== 'export')) {
    const row = db.prepare(
      'SELECT output FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
    ).get(documentId, stage) as any;
    if (row) {
      try { outputs[stage] = JSON.parse(row.output); } catch { outputs[stage] = row.output; }
    }
  }

  const md = renderMd(outputs, doc.title, nodeIds);
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${doc.title.replace(/[/\\?%*:|"<>]/g, '_')}.md"`);
  res.send(md);
});

// 导出项目全部文档为单个 Markdown（含分隔线）
renderRouter.get('/md-project/:projectId', (req: AuthRequest, res) => {
  const { projectId } = req.params;
  const docs = db.prepare('SELECT * FROM project_documents WHERE projectId = ? ORDER BY sortOrder ASC').all(projectId) as any[];

  const documents = docs.map((doc: any) => {
    const outputs: Record<string, any> = {};
    for (const stage of STAGES.filter(s => s !== 'export')) {
      const row = db.prepare(
        'SELECT output FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
      ).get(doc.id, stage) as any;
      if (row) {
        try { outputs[stage] = JSON.parse(row.output); } catch { outputs[stage] = row.output; }
      }
    }
    return { id: doc.id, title: doc.title, outputs };
  });

  const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(projectId) as any;
  const mdHeader = `# ${project?.name || '项目'} - 全部文档导出\n\n`;
  const md = mdHeader + renderMdMultiDocument(documents);

  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${(project?.name || 'project').replace(/[/\\?%*:|"<>]/g, '_')}_all.md"`);
  res.send(md);
});
