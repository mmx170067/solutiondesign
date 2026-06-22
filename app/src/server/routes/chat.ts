import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { chatStream, chatStructured } from '../pipeline/chat-client.js';
import { buildContext } from '../pipeline/context-builder.js';
import { getStagePrompt, getStageSchema } from '../../resources/prompts/stages.js';
import { AuthRequest } from '../middleware/auth.js';
import { addLog, updateLog } from '../pipeline/debug-logger.js';

export const chatRouter = Router();

function checkDocOwnership(documentId: string, userId: string): boolean {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return false;
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  return project?.ownerId === userId;
}

chatRouter.post('/stream', async (req: AuthRequest, res) => {
  const { documentId, message, stage = 'ideation', targetNodeIds, fullContext } = req.body;
  if (!documentId || !message) return res.status(400).json({ error: 'documentId 和 message 必填' });
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const userMsgId = uuid();
  db.prepare('INSERT INTO chat_history (id, documentId, stage, role, content, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run(userMsgId, documentId, stage, 'user', message, Date.now());

  // fullContext=true 时 buildContext 不传 targetNodeIds（使用全量上下文）
  const contextFilter = fullContext ? undefined : targetNodeIds;
  const context = await buildContext(documentId, doc.projectId, doc.docType, stage, contextFilter);
  const systemPrompt = getStagePrompt(doc.docType, stage);

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: systemPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
    { role: 'system', content: `文档类型: ${doc.docType}, 当前阶段: ${stage}` },
  ];
  if (context.priorOutputs) {
    messages.push({ role: 'system', content: `前置阶段产出:\n${context.priorOutputs}` });
  }
  if (context.refOutputs.length > 0) {
    messages.push({ role: 'system', content: `引用的其他文档输出:\n${context.refOutputs.join('\n---\n')}` });
  }
  if (targetNodeIds?.length) {
    messages.push({ role: 'system', content: `请只生成以下指定节点的内容（忽略未列出的节点）:\n${targetNodeIds.join(', ')}` });
  }
  messages.push(...context.history);
  messages.push({ role: 'user', content: message });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  let fullContent = '';
  try {
    for await (const chunk of chatStream(messages, req.user?.id)) {
      fullContent += chunk;
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }
    db.prepare('INSERT INTO chat_history (id, documentId, stage, role, content, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuid(), documentId, stage, 'assistant', fullContent, Date.now());
    db.prepare('UPDATE project_documents SET updatedAt = ? WHERE id = ?').run(Date.now(), documentId);
  } catch (e: any) {
    console.error('[chat/stream] Error:', e);
    res.write(`data: ${JSON.stringify({ type: 'error', content: `生成失败: ${e.message}` })}\n\n`);
  }
  res.write('data: [DONE]\n\n');
  res.end();
});

chatRouter.post('/structured', async (req: AuthRequest, res) => {
  const { documentId, stage = 'ideation', userInput, targetNodeIds, slideConfig } = req.body;
  if (!documentId) return res.status(400).json({ error: 'documentId 必填' });
  if (stage === 'content') return res.status(400).json({ error: '内容阶段使用流式聊天生成，无需结构化调用' });
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const context = await buildContext(documentId, doc.projectId, doc.docType, stage, targetNodeIds);
  const { structuredPrompt, schema } = getStageSchema(doc.docType, stage, slideConfig);

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: structuredPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
    { role: 'system', content: `文档类型: ${doc.docType}, 当前阶段: ${stage}` },
  ];
  if (context.priorOutputs) {
    messages.push({ role: 'system', content: `前置阶段产出:\n${context.priorOutputs}` });
  }

  // 幻灯片阶段注入当前母版视觉参数
  if (stage === 'prompts') {
    const settings = db.prepare('SELECT activeMasterId FROM project_slide_settings WHERE projectId = ?').get(doc.projectId) as any;
    if (settings?.activeMasterId) {
      const master = db.prepare('SELECT extractedParams FROM slide_masters WHERE id = ?').get(settings.activeMasterId) as any;
      if (master) {
        messages.push({ role: 'system', content: `当前项目使用的母版视觉规范参数（所有幻灯片必须使用此配色、字体、风格）：\n${master.extractedParams}` });
      }
    }
  }

  if (context.refOutputs.length > 0) {
    messages.push({ role: 'system', content: `引用的其他文档输出:\n${context.refOutputs.join('\n---\n')}` });
  }
  if (targetNodeIds?.length) {
    messages.push({ role: 'system', content: `请只生成以下指定节点的内容（忽略未列出的节点）:\n${targetNodeIds.join(', ')}` });
  }
  messages.push({ role: 'user', content: userInput || '请基于当前上下文生成本阶段产出' });

  try {
    const result = await chatStructured(messages, schema, req.user?.id);
    res.json({ data: result });
  } catch (e: any) {
    res.status(500).json({ error: `结构化输出失败: ${e.message}` });
  }
});

// 获取指定阶段提示词
chatRouter.get('/prompt/:docType/:stage', (req: AuthRequest, res) => {
  const { docType, stage } = req.params;
  const prompt = getStagePrompt(docType, stage);
  const { structuredPrompt } = getStageSchema(docType, stage);
  res.json({ prompt, structuredPrompt });
});

// 保存单条聊天消息
chatRouter.post('/message', (req: AuthRequest, res) => {
  const { documentId, stage, role, content } = req.body;
  if (!documentId || !stage || !role || !content) return res.status(400).json({ error: 'documentId, stage, role, content 必填' });
  if (!['user', 'assistant', 'system'].includes(role)) return res.status(400).json({ error: 'role 必须为 user, assistant 或 system' });
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const id = uuid();
  db.prepare('INSERT INTO chat_history (id, documentId, stage, role, content, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, documentId, stage, role, content, Date.now());
  res.json({ id });
});

// 分批生成：每个节点单独调用，避免回复过长
chatRouter.post('/structured-batch', async (req: AuthRequest, res) => {
  const { documentId, stage = 'prompts', nodeIds, userInput, slideConfig } = req.body;
  if (!documentId || !nodeIds?.length) return res.status(400).json({ error: 'documentId 和 nodeIds 必填' });
  if (stage === 'content') return res.status(400).json({ error: '内容阶段使用流式聊天生成，无需结构化调用' });
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const { schema } = getStageSchema(doc.docType, stage);
  if (!schema) return res.status(400).json({ error: `阶段 ${stage} 无对应 schema` });

  const merged: any = stage === 'prompts' ? { slides: [] } : {};
  const errors: { nodeId: string; error: string }[] = [];

  for (let i = 0; i < nodeIds.length; i++) {
    const nodeId = nodeIds[i];
    try {
      const context = await buildContext(documentId, doc.projectId, doc.docType, stage, [nodeId]);
      const { structuredPrompt } = getStageSchema(doc.docType, stage);

      const messages: { role: string; content: string }[] = [
        { role: 'system', content: structuredPrompt },
        { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
        { role: 'system', content: `文档类型: ${doc.docType}, 当前阶段: ${stage}, 当前节点: ${nodeId}` },
      ];
      if (context.priorOutputs) {
        messages.push({ role: 'system', content: `前置阶段产出(仅当前节点):\n${context.priorOutputs}` });
      }

      // 幻灯片阶段注入当前母版视觉参数
      if (stage === 'prompts') {
        const settings = db.prepare('SELECT activeMasterId FROM project_slide_settings WHERE projectId = ?').get(doc.projectId) as any;
        if (settings?.activeMasterId) {
          const master = db.prepare('SELECT extractedParams FROM slide_masters WHERE id = ?').get(settings.activeMasterId) as any;
          if (master) {
            messages.push({ role: 'system', content: `当前项目使用的母版视觉规范参数（所有幻灯片必须使用此配色、字体、风格）：\n${master.extractedParams}` });
          }
        }
      }
      if (context.refOutputs.length > 0) {
        messages.push({ role: 'system', content: `引用的其他文档输出:\n${context.refOutputs.join('\n---\n')}` });
      }
      messages.push({ role: 'user', content: userInput || `请生成节点 ${nodeId} 的内容` });

      const result = await chatStructured(messages, schema, req.user?.id);

      if (stage === 'prompts' && result.slides) {
        merged.slides.push(...result.slides);
      }
    } catch (e: any) {
      errors.push({ nodeId, error: e.message });
    }
  }

  res.json({ data: merged, errors: errors.length > 0 ? errors : undefined });
});

chatRouter.get('/history/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const stage = req.query.stage as string || '';
  const messages = stage
    ? db.prepare(
        'SELECT id, role, content, createdAt FROM chat_history WHERE documentId = ? AND stage = ? ORDER BY createdAt ASC LIMIT 100'
      ).all(req.params.documentId, stage)
    : db.prepare(
        'SELECT id, role, content, createdAt FROM chat_history WHERE documentId = ? ORDER BY createdAt ASC LIMIT 100'
      ).all(req.params.documentId);
  res.json({ messages });
});

chatRouter.post('/rollback', (req: AuthRequest, res) => {
  const { documentId, messageId, stage = 'ideation' } = req.body;
  if (!documentId || !messageId) return res.status(400).json({ error: 'documentId 和 messageId 必填' });
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });

  const msg = db.prepare('SELECT createdAt, documentId FROM chat_history WHERE id = ?').get(messageId) as any;
  if (!msg) return res.status(404).json({ error: '消息不存在' });
  if (msg.documentId !== documentId) return res.status(403).json({ error: '消息不属于该文档' });

  db.prepare('DELETE FROM chat_history WHERE documentId = ? AND stage = ? AND createdAt > ?')
    .run(documentId, stage, msg.createdAt);

  res.json({ success: true, stageCleared: stage });
});

// 删除单条消息
chatRouter.delete('/:documentId/message/:messageId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { documentId, messageId } = req.params;
  const msg = db.prepare('SELECT documentId FROM chat_history WHERE id = ?').get(messageId) as any;
  if (!msg) return res.status(404).json({ error: '消息不存在' });
  if (msg.documentId !== documentId) return res.status(403).json({ error: '消息不属于该文档' });
  db.prepare('DELETE FROM chat_history WHERE id = ?').run(messageId);
  res.json({ success: true });
});
