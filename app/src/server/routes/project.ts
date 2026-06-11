import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';

export const projectRouter = Router();

projectRouter.post('/', (req: AuthRequest, res) => {
  const { name, profile } = req.body;
  if (!name) return res.status(400).json({ error: '项目名称必填' });
  const id = uuid();
  const now = Date.now();
  db.prepare('INSERT INTO projects (id, name, ownerId, profile, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, name, req.user!.id, JSON.stringify(profile || {}), now, now);
  res.json({ id, name });
});

projectRouter.get('/', (req: AuthRequest, res) => {
  const projects = db.prepare('SELECT id, name, profile, createdAt, updatedAt FROM projects WHERE ownerId = ? ORDER BY updatedAt DESC')
    .all(req.user!.id);
  res.json({ projects });
});

projectRouter.get('/:id', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ? AND ownerId = ?')
    .get(req.params.id, req.user!.id) as any;
  if (!project) return res.status(404).json({ error: '项目不存在' });
  project.profile = JSON.parse(project.profile);
  if (project.stylePack) project.stylePack = JSON.parse(project.stylePack);
  const doc = db.prepare('SELECT * FROM documents WHERE projectId = ?').get(req.params.id) as any;
  const document = doc ? JSON.parse(doc.content) : null;
  res.json({ project, document });
});

projectRouter.delete('/:id', (req: AuthRequest, res) => {
  const result = db.prepare('DELETE FROM projects WHERE id = ? AND ownerId = ?').run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: '项目不存在' });
  res.json({ success: true });
});

projectRouter.post('/:id/update', (req: AuthRequest, res) => {
  const { profile, stylePack, templateId } = req.body;
  const now = Date.now();
  const existing = db.prepare('SELECT profile FROM projects WHERE id = ? AND ownerId = ?').get(req.params.id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: '项目不存在' });
  const currentProfile = existing.profile;
  const updates: string[] = [];
  const params: any[] = [];
  if (profile) { updates.push('profile = ?'); params.push(JSON.stringify(profile)); }
  if (stylePack !== undefined) { updates.push('stylePack = ?'); params.push(stylePack ? JSON.stringify(stylePack) : null); }
  if (templateId !== undefined) { updates.push('templateId = ?'); params.push(templateId || null); }
  updates.push('updatedAt = ?');
  params.push(now, req.params.id, req.user!.id);
  db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ? AND ownerId = ?`).run(...params);
  res.json({ success: true });
});

projectRouter.put('/:id/document', (req: AuthRequest, res) => {
  const { content } = req.body;
  const now = Date.now();
  const existing = db.prepare('SELECT version FROM documents WHERE projectId = ?').get(req.params.id);
  if (existing) {
    const version = (existing as any).version + 1;
    db.prepare('UPDATE documents SET content = ?, version = ?, updatedAt = ? WHERE projectId = ?')
      .run(JSON.stringify({ ...content, version, updatedAt: now }), version, now, req.params.id);
  } else {
    db.prepare('INSERT INTO documents (projectId, content, version, updatedAt) VALUES (?, ?, 1, ?)')
      .run(req.params.id, JSON.stringify({ ...content, version: 1, updatedAt: now }), now);
  }
  db.prepare('UPDATE projects SET updatedAt = ? WHERE id = ?').run(now, req.params.id);
  res.json({ success: true });
});

projectRouter.post('/:id/snapshot', (req: AuthRequest, res) => {
  const { stage } = req.body;
  const doc = db.prepare('SELECT content FROM documents WHERE projectId = ?').get(req.params.id) as any;
  if (!doc) return res.status(404).json({ error: '无文档内容' });
  const id = uuid();
  db.prepare('INSERT INTO snapshots (id, projectId, stage, document, createdAt) VALUES (?, ?, ?, ?, ?)')
    .run(id, req.params.id, stage || 'unknown', doc.content, Date.now());
  res.json({ id, stage });
});

projectRouter.get('/:id/snapshots', (req: AuthRequest, res) => {
  const snapshots = db.prepare('SELECT id, stage, createdAt FROM snapshots WHERE projectId = ? ORDER BY createdAt DESC')
    .all(req.params.id);
  res.json({ snapshots });
});

projectRouter.post('/:id/snapshot/:snapshotId/restore', (req: AuthRequest, res) => {
  const snap = db.prepare('SELECT document FROM snapshots WHERE id = ? AND projectId = ?')
    .get(req.params.snapshotId, req.params.id) as any;
  if (!snap) return res.status(404).json({ error: '快照不存在' });
  const now = Date.now();
  db.prepare('UPDATE documents SET content = ?, version = version + 1, updatedAt = ? WHERE projectId = ?')
    .run(snap.document, now, req.params.id);
  res.json({ success: true });
});
