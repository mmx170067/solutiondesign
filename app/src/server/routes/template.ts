import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { config } from '../config.js';
import { AuthRequest } from '../middleware/auth.js';
import { parseTemplate } from '../parser/template-parser.js';
import { gradeTemplate } from '../template-grader/grader.js';

export const templateRouter = Router();
const upload = multer({ dest: path.join(config.dataDir, 'uploads') });

templateRouter.post('/upload', upload.single('file'), async (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: '请选择文件' });
  const filePath = req.file.path;
  const ext = path.extname(req.file.originalname).toLowerCase();
  const type = ext === '.pptx' ? 'pptx' : ext === '.docx' ? 'docx' : ext === '.xlsx' ? 'xlsx' : 'unknown';
  if (type === 'unknown') {
    return res.status(400).json({ error: '仅支持 .pptx/.docx/.xlsx 文件' });
  }
  try {
    const parsed = await parseTemplate(filePath, type);
    const grading = gradeTemplate(parsed);
    const id = uuid();
    db.prepare('INSERT INTO templates (id, ownerId, name, type, filePath, parsedData, grading, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.user!.id, req.file.originalname, type, filePath, JSON.stringify(parsed), JSON.stringify(grading), Date.now());
    res.json({
      id,
      name: req.file.originalname,
      type,
      parsed: {
        layouts: parsed.layouts?.length || 0,
        placeholders: parsed.placeholders?.length || 0,
        hasTheme: !!parsed.theme,
        hasFonts: !!parsed.fonts,
      },
      grading,
    });
  } catch (e: any) {
    res.status(500).json({ error: `模板解析失败: ${e.message}` });
  }
});

templateRouter.get('/', (req: AuthRequest, res) => {
  const templates = db.prepare('SELECT id, name, type, grading, createdAt FROM templates WHERE ownerId = ? OR isBuiltIn = 1 ORDER BY createdAt DESC')
    .all(req.user!.id);
  res.json({ templates });
});

templateRouter.get('/:id', (req: AuthRequest, res) => {
  const tpl = db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id) as any;
  if (!tpl) return res.status(404).json({ error: '模板不存在' });
  tpl.parsedData = JSON.parse(tpl.parsedData);
  tpl.grading = JSON.parse(tpl.grading);
  res.json(tpl);
});
