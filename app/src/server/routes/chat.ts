import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { chatStream, chatStructured } from '../pipeline/chat-client.js';
import { buildContext } from '../pipeline/context-builder.js';
import { stagePrompts, stageSchemas, stageStructuredPrompts } from '../../resources/prompts/stages.js';
import { AuthRequest } from '../middleware/auth.js';

export const chatRouter = Router();

chatRouter.post('/stream', async (req: AuthRequest, res) => {
  const { projectId, message, stage = 'ideation' } = req.body;
  if (!projectId || !message) return res.status(400).json({ error: 'projectId 和 message 必填' });

  // 保存用户消息
  const userMsgId = uuid();
  db.prepare('INSERT INTO chat_history (id, projectId, role, content, createdAt) VALUES (?, ?, ?, ?, ?)')
    .run(userMsgId, projectId, 'user', message, Date.now());

  // 构建上下文
  const context = await buildContext(projectId, stage);
  const systemPrompt = stagePrompts[stage] || stagePrompts.ideation;

  // 组装消息
  const messages: { role: string; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
  ];
  if (context.stylePack) {
    messages.push({ role: 'system', content: `风格包: ${JSON.stringify(context.stylePack)}` });
  }
  if (context.document) {
    messages.push({ role: 'system', content: `当前文档结构: ${JSON.stringify(context.document.structure?.slice(0, 20))}` });
  }
  if (context.knowledge && context.knowledge.length > 0) {
    messages.push({
      role: 'system',
      content: `知识库相关片段:\n${context.knowledge.slice(0, 5).map((k: any) => `[${k.source}] ${k.content.slice(0, 300)}`).join('\n\n')}`,
    });
  }
  messages.push(...context.history.slice(-8));
  messages.push({ role: 'user', content: message });

  // SSE 流式输出
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  let fullContent = '';
  try {
    for await (const chunk of chatStream(messages, req.user?.id)) {
      fullContent += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }
    // 保存 AI 响应
    db.prepare('INSERT INTO chat_history (id, projectId, role, content, createdAt) VALUES (?, ?, ?, ?, ?)')
      .run(uuid(), projectId, 'assistant', fullContent, Date.now());
    // 更新项目时间戳
    db.prepare('UPDATE projects SET updatedAt = ? WHERE id = ?').run(Date.now(), projectId);
  } catch (e: any) {
    console.error('[chat/stream] Error:', e);
    const errorMsg = { type: 'error', content: `生成失败: ${e.message}` };
    res.write(`data: ${JSON.stringify(errorMsg)}\n\n`);
  }
  res.write('data: [DONE]\n\n');
  res.end();
});

chatRouter.post('/structured', async (req: AuthRequest, res) => {
  const { projectId, stage = 'ideation', userInput } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId 必填' });

  const context = await buildContext(projectId, stage);
  const systemPrompt = stageStructuredPrompts[stage] || stagePrompts[stage] || stagePrompts.ideation;
  const schema = stageSchemas[stage];

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
  ];
  if (context.document) {
    messages.push({ role: 'system', content: `当前文档: ${JSON.stringify(context.document)}` });
  }
  messages.push(...context.history.slice(-5));
  messages.push({ role: 'user', content: userInput || '请基于当前上下文生成本阶段产出' });

  try {
    const result = await chatStructured(messages, schema, req.user?.id);
    res.json({ data: result });
  } catch (e: any) {
    res.status(500).json({ error: `结构化输出失败: ${e.message}` });
  }
});

chatRouter.get('/history/:projectId', (req: AuthRequest, res) => {
  const { projectId } = req.params;
  const messages = db.prepare(
    'SELECT id, role, content, createdAt FROM chat_history WHERE projectId = ? ORDER BY createdAt ASC LIMIT 100'
  ).all(projectId);
  res.json({ messages });
});
