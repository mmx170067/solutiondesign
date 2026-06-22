import { Router } from 'express';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';

export const nodeStatusRouter = Router();

function checkDocOwnership(documentId: string, userId: string): boolean {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return false;
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  return project?.ownerId === userId;
}

// ====== Stage Locks ======

nodeStatusRouter.get('/locks/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const rows = db.prepare('SELECT stage, locked FROM stage_locks WHERE documentId = ?')
    .all(req.params.documentId) as any[];
  const locks: Record<string, boolean> = {};
  for (const r of rows) locks[r.stage] = !!r.locked;
  res.json({ locks });
});

nodeStatusRouter.put('/locks/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { stage, locked } = req.body;
  if (!stage) return res.status(400).json({ error: 'stage 必填' });
  db.prepare(
    'INSERT INTO stage_locks (documentId, stage, locked, updatedAt) VALUES (?, ?, ?, ?) ON CONFLICT(documentId, stage) DO UPDATE SET locked = ?, updatedAt = ?'
  ).run(req.params.documentId, stage, locked ? 1 : 0, Date.now(), locked ? 1 : 0, Date.now());
  res.json({ success: true });
});

// ====== Node Completions ======

nodeStatusRouter.get('/completions/:documentId/:stage', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const rows = db.prepare('SELECT nodeId, completed FROM node_completions WHERE documentId = ? AND stage = ?')
    .all(req.params.documentId, req.params.stage) as any[];
  const completions: Record<string, boolean> = {};
  for (const r of rows) completions[r.nodeId] = !!r.completed;
  res.json({ completions });
});

nodeStatusRouter.put('/completions/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { stage, nodeId, completed } = req.body;
  if (!stage || !nodeId) return res.status(400).json({ error: 'stage 和 nodeId 必填' });
  db.prepare(
    'INSERT INTO node_completions (documentId, stage, nodeId, completed, updatedAt) VALUES (?, ?, ?, ?, ?) ON CONFLICT(documentId, stage, nodeId) DO UPDATE SET completed = ?, updatedAt = ?'
  ).run(req.params.documentId, stage, nodeId, completed ? 1 : 0, Date.now(), completed ? 1 : 0, Date.now());
  res.json({ success: true });
});

nodeStatusRouter.put('/completions/:documentId/batch', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { stage, nodeIds, completed } = req.body;
  if (!stage || !nodeIds?.length) return res.status(400).json({ error: 'stage 和 nodeIds 必填' });
  const stmt = db.prepare(
    'INSERT INTO node_completions (documentId, stage, nodeId, completed, updatedAt) VALUES (?, ?, ?, ?, ?) ON CONFLICT(documentId, stage, nodeId) DO UPDATE SET completed = ?, updatedAt = ?'
  );
  const now = Date.now();
  const v = completed ? 1 : 0;
  for (const nodeId of nodeIds) {
    stmt.run(req.params.documentId, stage, nodeId, v, now, v, now);
  }
  res.json({ success: true });
});
