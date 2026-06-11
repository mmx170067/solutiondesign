import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { chatStructured } from '../pipeline/chat-client.js';
import { buildContext } from '../pipeline/context-builder.js';
import { stagePrompts, stageSchemas, stageStructuredPrompts } from '../../resources/prompts/stages.js';
import { AuthRequest } from '../middleware/auth.js';

export const stageRouter = Router();

// 获取所有阶段输出
stageRouter.get('/:projectId', (req: AuthRequest, res) => {
  const rows = db.prepare(
    'SELECT id, stage, output, createdAt, updatedAt FROM stage_outputs WHERE projectId = ? ORDER BY rowid ASC'
  ).all(req.params.projectId);
  res.json({ stages: rows.map(r => ({ ...r, output: JSON.parse(r.output) })) });
});

// 保存阶段输出
stageRouter.put('/:projectId/:stage', (req: AuthRequest, res) => {
  const { projectId, stage } = req.params;
  const { output } = req.body;
  const id = `${projectId}_${stage}`;
  db.prepare(`
    INSERT INTO stage_outputs (id, projectId, stage, output, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(projectId, stage) DO UPDATE SET output = excluded.output, updatedAt = excluded.updatedAt
  `).run(id, projectId, stage, JSON.stringify(output), Date.now(), Date.now());
  res.json({ success: true });
});

// 对某个阶段的输出进行 AI 修正 — 返回新结构化输出
stageRouter.post('/:projectId/:stage/refine', async (req: AuthRequest, res) => {
  const { projectId, stage } = req.params;
  const { userInput } = req.body;
  if (!userInput) return res.status(400).json({ error: 'userInput 必填' });

  const row = db.prepare('SELECT output FROM stage_outputs WHERE projectId = ? AND stage = ?').get(projectId, stage) as any;
  const currentOutput = row ? JSON.parse(row.output) : null;

  const context = await buildContext(projectId, stage);
  const systemPrompt = stageStructuredPrompts[stage] || stagePrompts[stage] || stagePrompts.ideation;
  const schema = stageSchemas[stage];
  if (!schema) return res.status(400).json({ error: `阶段 ${stage} 无对应 schema` });

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
  ];
  if (context.document) {
    messages.push({ role: 'system', content: `当前文档: ${JSON.stringify(context.document)}` });
  }
  if (currentOutput) {
    messages.push({ role: 'system', content: `当前已有输出（保留合理内容，按用户要求调整）:\n${JSON.stringify(currentOutput, null, 2)}` });
  }
  messages.push(...context.history.slice(-5));
  messages.push({
    role: 'user',
    content: `请根据以下修正要求重新生成：\n${userInput}`,
  });

  try {
    const result = await chatStructured(messages, schema, req.user?.id);
    // 保存修正后的输出
    const id = `${projectId}_${stage}`;
    const existingRow = db.prepare('SELECT id FROM stage_outputs WHERE projectId = ? AND stage = ?').get(projectId, stage) as any;
    if (existingRow) {
      db.prepare('UPDATE stage_outputs SET output = ?, updatedAt = ? WHERE projectId = ? AND stage = ?')
        .run(JSON.stringify(result), Date.now(), projectId, stage);
    } else {
      db.prepare('INSERT INTO stage_outputs (id, projectId, stage, output, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, projectId, stage, JSON.stringify(result), Date.now(), Date.now());
    }
    res.json({ output: result });
  } catch (e: any) {
    console.error('[refine] Error:', e);
    res.status(500).json({ error: `修正失败: ${e.message}` });
  }
});
