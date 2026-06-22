import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import path from 'path';
import fs from 'fs';
import { db, DOC_TYPES } from '../storage/database.js';
import { config } from '../config.js';
import { AuthRequest } from '../middleware/auth.js';

const DOC_TYPE_SET = new Set(DOC_TYPES);

function safeJsonParse(str: string): any {
  try { return JSON.parse(str); } catch { return {}; }
}

export const projectRouter = Router();

// ==== 项目管理 ====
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
  const projects = db.prepare(
    'SELECT id, name, profile, createdAt, updatedAt FROM projects WHERE ownerId = ? ORDER BY updatedAt DESC'
  ).all(req.user!.id);
  for (const p of projects as any[]) {
    p.profile = safeJsonParse(p.profile || '{}');
  }
  res.json({ projects });
});

projectRouter.get('/:id', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ? AND ownerId = ?')
    .get(req.params.id, req.user!.id) as any;
  if (!project) return res.status(404).json({ error: '项目不存在' });
  project.profile = safeJsonParse(project.profile);
  const docs = db.prepare(
    'SELECT id, docType, title, status, parentId, sortOrder, createdAt, updatedAt FROM project_documents WHERE projectId = ? ORDER BY sortOrder ASC, createdAt ASC'
  ).all(req.params.id);
  // 按 DOC_TYPES 顺序排序（阶段先后）
  const typeOrder = Object.fromEntries(DOC_TYPES.map((t, i) => [t, i]));
  docs.sort((a: any, b: any) => (typeOrder[a.docType] ?? 999) - (typeOrder[b.docType] ?? 999));
  res.json({ project, documents: docs });
});

projectRouter.delete('/:id', (req: AuthRequest, res) => {
  const result = db.prepare('DELETE FROM projects WHERE id = ? AND ownerId = ?').run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: '项目不存在' });
  res.json({ success: true });
});

projectRouter.patch('/:id', (req: AuthRequest, res) => {
  const { profile } = req.body;
  const now = Date.now();
  const existing = db.prepare('SELECT id FROM projects WHERE id = ? AND ownerId = ?').get(req.params.id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: '项目不存在' });
  if (profile) {
    db.prepare('UPDATE projects SET profile = ?, updatedAt = ? WHERE id = ? AND ownerId = ?')
      .run(JSON.stringify(profile), now, req.params.id, req.user!.id);
  } else {
    db.prepare('UPDATE projects SET updatedAt = ? WHERE id = ? AND ownerId = ?').run(now, req.params.id, req.user!.id);
  }
  res.json({ success: true });
});

// ==== 项目内文档管理 ====
projectRouter.post('/:projectId/document', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const { docType, title, parentId } = req.body;
  if (!docType || !DOC_TYPE_SET.has(docType)) return res.status(400).json({ error: 'docType 无效' });
  if (!title) return res.status(400).json({ error: 'title 必填' });
  const id = uuid();
  const now = Date.now();
  const maxSort = db.prepare(
    'SELECT MAX(sortOrder) as m FROM project_documents WHERE projectId = ?'
  ).get(req.params.projectId) as any;
  const sortOrder = (maxSort?.m ?? -1) + 1;
  db.prepare(
    'INSERT INTO project_documents (id, projectId, docType, title, parentId, sortOrder, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, req.params.projectId, docType, title, parentId || null, sortOrder, now, now);
  db.prepare('UPDATE projects SET updatedAt = ? WHERE id = ?').run(now, req.params.projectId);
  res.json({ id, docType, title, parentId: parentId || null });
});

projectRouter.patch('/:projectId/document/:documentId', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const { title } = req.body;
  const now = Date.now();
  db.prepare('UPDATE project_documents SET title = ?, updatedAt = ? WHERE id = ?')
    .run(title, now, req.params.documentId);
  db.prepare('UPDATE projects SET updatedAt = ? WHERE id = ?').run(now, req.params.projectId);
  res.json({ success: true });
});

projectRouter.delete('/:projectId/document/:documentId', (req: AuthRequest, res) => {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(req.params.documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });
  if (doc.projectId !== req.params.projectId) return res.status(403).json({ error: '文档不属于该项目' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  db.prepare('DELETE FROM project_documents WHERE id = ?').run(req.params.documentId);
  res.json({ success: true });
});

// ==== 跨文档引用 ====
projectRouter.get('/:projectId/references/:documentId', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const refs = db.prepare(`
    SELECT dr.id, dr.documentId, dr.refDocumentId, dr.refStage, dr.refVersion, dr.note, dr.createdAt,
           pd.title as refTitle, pd.docType as refDocType
    FROM document_refs dr
    JOIN project_documents pd ON pd.id = dr.refDocumentId
    WHERE dr.documentId = ?
  `).all(req.params.documentId);
  // 也返回可作为引用的候选文档（项目的其他文档）
  const candidates = db.prepare(
    'SELECT id, docType, title FROM project_documents WHERE projectId = ? AND id != ? ORDER BY createdAt ASC'
  ).all(req.params.projectId, req.params.documentId);
  res.json({ refs, candidates });
});

projectRouter.post('/:projectId/references', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  const { documentId, refDocumentId, refStage, refVersion, note } = req.body;
  if (!documentId || !refDocumentId) return res.status(400).json({ error: 'documentId 和 refDocumentId 必填' });
  if (documentId === refDocumentId) return res.status(400).json({ error: '不能引用自身' });
  const id = uuid();
  db.prepare(
    'INSERT INTO document_refs (id, documentId, refDocumentId, refStage, refVersion, note, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, documentId, refDocumentId, refStage ?? null, refVersion ?? null, note ?? null, Date.now());
  res.json({ id });
});

projectRouter.delete('/:projectId/references/:refId', (req: AuthRequest, res) => {
  const ref = db.prepare('SELECT documentId FROM document_refs WHERE id = ?').get(req.params.refId) as any;
  if (!ref) return res.status(404).json({ error: '引用不存在' });
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(ref.documentId) as any;
  if (!doc || doc.projectId !== req.params.projectId) return res.status(403).json({ error: '引用不属于该项目' });
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });
  db.prepare('DELETE FROM document_refs WHERE id = ?').run(req.params.refId);
  res.json({ success: true });
});

// ==== 幻灯片全局设置 ====
projectRouter.get('/:projectId/slide-settings', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });

  let settings = db.prepare('SELECT * FROM project_slide_settings WHERE projectId = ?')
    .get(req.params.projectId) as any;

  if (!settings) {
    return res.json({
      projectId: req.params.projectId,
      activeMasterId: null,
      aspectRatio: '16:9',
      globalElements: [],
      defaultBackground: null,
    });
  }

  settings.globalElements = JSON.parse(settings.globalElements || '[]');
  settings.defaultBackground = settings.defaultBackground ? JSON.parse(settings.defaultBackground) : null;

  // 为每个含 filePath 的全局元素读取 base64 用于前端预览
  for (const el of settings.globalElements) {
      if (el.filePath) {
        try {
          const fullPath = path.join(config.dataDir, el.filePath);
          const normalizedBase = path.resolve(config.dataDir) + path.sep;
          if (!path.resolve(fullPath).startsWith(normalizedBase)) continue;
          if (fs.existsSync(fullPath)) {
          el.imageBase64 = fs.readFileSync(fullPath).toString('base64');
        }
      } catch {}
    }
  }

  res.json(settings);
});

projectRouter.put('/:projectId/slide-settings', (req: AuthRequest, res) => {
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(req.params.projectId) as any;
  if (!project || project.ownerId !== req.user!.id) return res.status(403).json({ error: '无权操作' });

  const { activeMasterId, aspectRatio, globalElements, defaultBackground } = req.body;
  const now = Date.now();

  // 处理全局元素中的 Logo 图片上传
  const processedElements = (globalElements || []).map((el: any) => {
    if (el.imageFile && el.type === 'image') {
      const logosDir = path.join(config.dataDir, 'uploads', 'logos', req.params.projectId);
      fs.mkdirSync(logosDir, { recursive: true });
      const filename = `${uuid()}.png`;
      const filePath = path.join(logosDir, filename);
      fs.writeFileSync(filePath, Buffer.from(el.imageFile, 'base64'));
      const relativePath = `uploads/logos/${req.params.projectId}/${filename}`;
      return { ...el, filePath: relativePath, imageBase64: undefined, imageFile: undefined };
    }
    const clean = { ...el };
    delete clean.imageFile;
    delete clean.imageBase64;
    return clean;
  });

  db.prepare(`
    INSERT INTO project_slide_settings (projectId, activeMasterId, aspectRatio, globalElements, defaultBackground, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(projectId) DO UPDATE SET
      activeMasterId = excluded.activeMasterId,
      aspectRatio = excluded.aspectRatio,
      globalElements = excluded.globalElements,
      defaultBackground = excluded.defaultBackground,
      updatedAt = excluded.updatedAt
  `).run(
    req.params.projectId,
    activeMasterId || null,
    aspectRatio || '16:9',
    JSON.stringify(processedElements),
    defaultBackground ? JSON.stringify(defaultBackground) : null,
    now,
  );

  res.json({ success: true });
});
