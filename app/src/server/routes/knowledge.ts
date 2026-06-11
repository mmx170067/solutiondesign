import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { config } from '../config.js';
import { AuthRequest } from '../middleware/auth.js';
import { parseKnowledgeFile } from '../parser/knowledge-parser.js';
import { chunkText } from '../parser/chunker.js';

export const knowledgeRouter = Router();
const upload = multer({ dest: path.join(config.dataDir, 'uploads') });

knowledgeRouter.post('/ingest', upload.array('files'), async (req: AuthRequest, res) => {
  const { projectId, text } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const inputs: { name: string; content: string }[] = [];
  const files = req.files as Express.Multer.File[];

  if (files?.length) {
    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();
      const content = await parseKnowledgeFile(file.path, ext);
      inputs.push({ name: file.originalname, content });
    }
  }
  if (text) {
    inputs.push({ name: `pasted_${Date.now()}.txt`, content: text });
  }

  if (inputs.length === 0) return res.status(400).json({ error: '请上传文件或粘贴文本' });

  const now = Date.now();
  let totalChunks = 0;

  const insertChunk = db.prepare(
    'INSERT INTO knowledge_chunks (id, projectId, source, content, keywords, position, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertIndex = db.prepare('INSERT OR IGNORE INTO knowledge_index (keyword, chunkId, projectId) VALUES (?, ?, ?)');

  for (const input of inputs) {
    const chunks = chunkText(input.content, 500);
    for (let i = 0; i < chunks.length; i++) {
      const id = uuid();
      const keywords = extractKeywords(chunks[i]);
      insertChunk.run(id, projectId, input.name, chunks[i], JSON.stringify(keywords), i, now);
      for (const kw of keywords) {
        insertIndex.run(kw, id, projectId);
      }
      totalChunks++;
    }
  }

  res.json({ success: true, totalChunks });
});

knowledgeRouter.post('/search', (req: AuthRequest, res) => {
  const { projectId, query, limit = 15 } = req.body;
  if (!projectId || !query) return res.status(400).json({ error: 'projectId 和 query 必填' });

  const keywords = extractKeywords(query);
  if (keywords.length === 0) return res.json({ chunks: [] });

  const placeholders = [projectId, ...keywords, limit];
  const chunks = db.prepare(`
    SELECT kc.* FROM knowledge_chunks kc
    JOIN knowledge_index ki ON ki.chunkId = kc.id
    WHERE kc.projectId = ? AND ki.keyword IN (${keywords.map(() => '?').join(',')})
    GROUP BY kc.id
    ORDER BY COUNT(ki.keyword) DESC
    LIMIT ?
  `).all(...placeholders);

  res.json({ chunks });
});

knowledgeRouter.get('/:projectId', (req: AuthRequest, res) => {
  const chunks = db.prepare(
    'SELECT id, source, content, position, createdAt FROM knowledge_chunks WHERE projectId = ? ORDER BY position ASC'
  ).all(req.params.projectId);
  res.json({ chunks });
});

knowledgeRouter.delete('/:chunkId', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM knowledge_chunks WHERE id = ?').run(req.params.chunkId);
  db.prepare('DELETE FROM knowledge_index WHERE chunkId = ?').run(req.params.chunkId);
  res.json({ success: true });
});

function extractKeywords(text: string): string[] {
  const allCn: string[] = [];
  const chars = text.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  for (const segment of chars) {
    // 提取 2-6 字连续片段（含重叠 n-gram）
    for (let len = 2; len <= Math.min(6, segment.length); len++) {
      for (let i = 0; i <= segment.length - len; i++) {
        allCn.push(segment.slice(i, i + len));
      }
    }
  }
  const en = text.match(/[a-zA-Z]{3,}/g) || [];
  const combined = [...allCn, ...en.map(w => w.toLowerCase())];
  const frequency: Record<string, number> = {};
  combined.forEach(w => { frequency[w] = (frequency[w] || 0) + 1; });
  return Object.entries(frequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 50)
    .map(([word]) => word);
}
