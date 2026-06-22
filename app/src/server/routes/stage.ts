import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { chatStructured } from '../pipeline/chat-client.js';
import { buildContext } from '../pipeline/context-builder.js';
import { getStagePrompt, getStageSchema } from '../../resources/prompts/stages.js';
import { AuthRequest } from '../middleware/auth.js';
import { addLog, updateLog } from '../pipeline/debug-logger.js';

function checkDocOwnership(documentId: string, userId: string): boolean {
  const doc = db.prepare('SELECT projectId FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return false;
  const project = db.prepare('SELECT ownerId FROM projects WHERE id = ?').get(doc.projectId) as any;
  return project?.ownerId === userId;
}

function safeJsonParse(str: string): any {
  try { return JSON.parse(str); } catch { return null; }
}

function checkLock(documentId: string, stage: string): boolean {
  const row = db.prepare('SELECT locked FROM stage_locks WHERE documentId = ? AND stage = ?').get(documentId, stage) as any;
  return row ? !!row.locked : false;
}

export const stageRouter = Router();

// 获取某文档所有阶段的输出
stageRouter.get('/:documentId', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const rows = db.prepare(
    'SELECT id, stage, version, output, parentVersionId, createdAt FROM stage_outputs WHERE documentId = ? ORDER BY stage ASC, version ASC'
  ).all(req.params.documentId);
  const grouped: Record<string, any[]> = {};
  for (const r of rows) {
    const s = (r as any).stage;
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push({ ...r, output: safeJsonParse((r as any).output) });
  }
  res.json({ stages: grouped });
});

// 获取文档 + stage 的最新版本
stageRouter.get('/:documentId/:stage/latest', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const row = db.prepare(
    'SELECT id, stage, version, output, createdAt FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
  ).get(req.params.documentId, req.params.stage) as any;
  if (!row) return res.json({ output: null });
  res.json({ output: safeJsonParse(row.output), version: row.version, createdAt: row.createdAt });
});

// 保存阶段输出（自动递增版本）
stageRouter.put('/:documentId/:stage', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { documentId, stage } = req.params;
  if (checkLock(documentId, stage)) return res.status(403).json({ error: `"${stage}" 阶段已锁定，无法修改` });
  const { output, parentVersionId } = req.body;
  const maxVer = db.prepare(
    'SELECT MAX(version) as v FROM stage_outputs WHERE documentId = ? AND stage = ?'
  ).get(documentId, stage) as any;
  const version = (maxVer?.v ?? 0) + 1;
  const id = `${documentId}_${stage}_v${version}`;
  db.prepare(
    'INSERT INTO stage_outputs (id, documentId, stage, version, output, parentVersionId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, documentId, stage, version, JSON.stringify(output), parentVersionId ?? null, Date.now());
  res.json({ id, version, success: true });
});

// AI 修正（创建新版本）
stageRouter.post('/:documentId/:stage/refine', async (req: AuthRequest, res) => {
  const { documentId, stage } = req.params;
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { userInput } = req.body;
  if (!userInput) return res.status(400).json({ error: 'userInput 必填' });
  if (stage === 'content') return res.status(400).json({ error: '内容阶段请直接在聊天面板中对话修正' });
  if (checkLock(documentId, stage)) return res.status(403).json({ error: `"${stage}" 阶段已锁定，无法修改` });

  const prevRow = db.prepare(
    'SELECT id, version, output FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
  ).get(documentId, stage) as any;
  const currentOutput = prevRow ? safeJsonParse(prevRow.output) : null;

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const context = await buildContext(documentId, doc.projectId, doc.docType, stage);
  const { structuredPrompt, schema } = getStageSchema(doc.docType, stage);
  if (!schema) return res.status(400).json({ error: `阶段 ${stage} 无对应 schema` });

  const messages: { role: string; content: string }[] = [
    { role: 'system', content: structuredPrompt },
    { role: 'system', content: `项目画像: ${JSON.stringify(context.profile)}` },
  ];
  if (currentOutput) {
    messages.push({ role: 'system', content: `当前已有输出（保留合理内容，按用户要求调整）:\n${JSON.stringify(currentOutput, null, 2)}` });
  }
  messages.push(...context.history.slice(-5));
  messages.push({ role: 'user', content: `请根据以下修正要求重新生成：\n${userInput}` });

  try {
    const result = await chatStructured(messages, schema, req.user?.id);
    const version = (prevRow?.version ?? 0) + 1;
    const id = `${documentId}_${stage}_v${version}`;
    db.prepare(
      'INSERT INTO stage_outputs (id, documentId, stage, version, output, parentVersionId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, documentId, stage, version, JSON.stringify(result), prevRow?.id ?? null, Date.now());
    res.json({ output: result, version });
  } catch (e: any) {
    console.error('[refine] Error:', e);
    res.status(500).json({ error: `修正失败: ${e.message}` });
  }
});

// 重新生成（从头生成，覆盖当前版本）
stageRouter.post('/:documentId/:stage/regenerate', async (req: AuthRequest, res) => {
  const { documentId, stage } = req.params;
  if (!checkDocOwnership(documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { targetNodeIds } = req.body;
  if (stage === 'content') return res.status(400).json({ error: '内容阶段请直接在聊天面板中重新对话生成' });
  if (checkLock(documentId, stage)) return res.status(403).json({ error: `"${stage}" 阶段已锁定，无法修改` });

  const doc = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(documentId) as any;
  if (!doc) return res.status(404).json({ error: '文档不存在' });

  const context = await buildContext(documentId, doc.projectId, doc.docType, stage, targetNodeIds);
  const { structuredPrompt, schema } = getStageSchema(doc.docType, stage);
  if (!schema) return res.status(400).json({ error: `阶段 ${stage} 无对应 schema` });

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
  messages.push(...context.history);
  messages.push({ role: 'user', content: '请重新生成本阶段完整产出' });

  const logId = addLog({ action: 'regenerate', documentId, stage, status: 'pending', messages, model: undefined, provider: undefined });
  const startTime = Date.now();

  try {
    const result = await chatStructured(messages, schema, req.user?.id);
    updateLog(logId, { status: 'success', response: result, durationMs: Date.now() - startTime });
    const maxVer = db.prepare(
      'SELECT MAX(version) as v FROM stage_outputs WHERE documentId = ? AND stage = ?'
    ).get(documentId, stage) as any;
    const version = (maxVer?.v ?? 0) + 1;
    const id = `${documentId}_${stage}_v${version}`;
    db.prepare(
      'INSERT INTO stage_outputs (id, documentId, stage, version, output, parentVersionId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, documentId, stage, version, JSON.stringify(result), null, Date.now());
    res.json({ output: result, version });
  } catch (e: any) {
    updateLog(logId, { status: 'error', error: e.message, durationMs: Date.now() - startTime });
    console.error('[regenerate] Error:', e);
    res.status(500).json({ error: `重新生成失败: ${e.message}` });
  }
});

// 删除单个版本
stageRouter.delete('/:documentId/:stage/version/:version', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { documentId, stage, version } = req.params;
  const result = db.prepare(
    'DELETE FROM stage_outputs WHERE documentId = ? AND stage = ? AND version = ?'
  ).run(documentId, stage, parseInt(version));
  res.json({ success: result.changes > 0 });
});

// 回退到指定版本（将旧版本 output 复制为新版本）
stageRouter.post('/:documentId/:stage/rollback/:version', (req: AuthRequest, res) => {
  if (!checkDocOwnership(req.params.documentId, req.user!.id)) return res.status(403).json({ error: '无权操作' });
  const { documentId, stage, version: targetVersion } = req.params;

  const target = db.prepare(
    'SELECT id, output FROM stage_outputs WHERE documentId = ? AND stage = ? AND version = ?'
  ).get(documentId, stage, parseInt(targetVersion)) as any;
  if (!target) return res.status(404).json({ error: `版本 ${targetVersion} 不存在` });

  const maxVer = db.prepare(
    'SELECT MAX(version) as v FROM stage_outputs WHERE documentId = ? AND stage = ?'
  ).get(documentId, stage) as any;
  const newVersion = (maxVer?.v ?? 0) + 1;
  const newId = `${documentId}_${stage}_v${newVersion}`;
  db.prepare(
    'INSERT INTO stage_outputs (id, documentId, stage, version, output, parentVersionId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(newId, documentId, stage, newVersion, target.output, target.id, Date.now());

  const output = safeJsonParse(target.output);
  res.json({ output, version: newVersion, rollbackFrom: parseInt(targetVersion) });
});
