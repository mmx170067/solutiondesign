import { db, STAGES } from '../storage/database.js';

function safeJsonParse(str: string): any {
  try { return JSON.parse(str); } catch { return null; }
}

interface ContextResult {
  profile: any;
  history: { role: string; content: string }[];
  priorOutputs: string;
  refOutputs: string[];
  targetNodeIds?: string[];
}

function filterChaptersByIds(chapters: any[], targetIds: Set<string>): any[] {
  return chapters.filter((c: any) => targetIds.has(c.id));
}

export async function buildContext(
  documentId: string,
  projectId: string,
  docType: string,
  currentStage: string,
  targetNodeIds?: string[]
): Promise<ContextResult> {
  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
  const profile = projectRow ? safeJsonParse(projectRow.profile) : null;

  const historyRows = db.prepare(
    'SELECT role, content FROM chat_history WHERE documentId = ? AND stage = ? ORDER BY createdAt ASC'
  ).all(documentId, currentStage) as any[];
  const history = historyRows.slice(-20);

  const currentIdx = STAGES.indexOf(currentStage as any);
  const priorStages = currentIdx > 0 ? STAGES.slice(0, currentIdx) : [];
  const targetSet = targetNodeIds?.length ? new Set(targetNodeIds) : null;
  const priorParts: string[] = [];
  for (const s of priorStages) {
    const row = db.prepare(
      'SELECT output FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
    ).get(documentId, s) as any;
    if (row) {
      let parsed = safeJsonParse(row.output);
      if (!parsed) continue;
      if (targetSet) {
        if (s === 'outline' && parsed.chapters) {
          parsed = { ...parsed, chapters: filterChaptersByIds(parsed.chapters, targetSet) };
        }
      }
      let str = JSON.stringify(parsed, null, 2);
      if (str.length > 8000) {
        const truncated = str.slice(0, 8000);
        const lastBrace = truncated.lastIndexOf('}');
        str = lastBrace >= 0 ? truncated.slice(0, lastBrace + 1) : truncated;
      }
      priorParts.push(`=== ${s} 阶段输出 ===\n${str}`);
    }
  }

  // 包含当前阶段已有产出（方便刷新/补全时 AI 了解已有内容）
  const currentRow = db.prepare(
    'SELECT output FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
  ).get(documentId, currentStage) as any;
  if (currentRow) {
    let parsed = safeJsonParse(currentRow.output);
    if (parsed) {
      let str = typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2);
    if (str.length > 8000) {
      str = str.slice(0, 8000);
    }
      priorParts.push(`=== 当前阶段已有输出 (${currentStage}) ===\n${str}`);
    }
  }

  // 跨文档引用
  const refRows = db.prepare(
    'SELECT refDocumentId, refStage, refVersion FROM document_refs WHERE documentId = ?'
  ).all(documentId) as any[];
  const refOutputs: string[] = [];
  for (const ref of refRows) {
    const row = db.prepare(
      'SELECT output, version FROM stage_outputs WHERE documentId = ? AND stage = ? ORDER BY version DESC LIMIT 1'
    ).get(ref.refDocumentId, ref.refStage ?? 'ideation') as any;
    if (row) {
      const parsed = safeJsonParse(row.output);
      if (parsed) {
        const refDoc = db.prepare('SELECT title, docType FROM project_documents WHERE id = ?').get(ref.refDocumentId) as any;
      let refStr = JSON.stringify(parsed, null, 2);
      if (refStr.length > 1500) {
        const refTrunc = refStr.slice(0, 1500);
        const refBrace = refTrunc.lastIndexOf('}');
        refStr = refBrace >= 0 ? refTrunc.slice(0, refBrace + 1) : refTrunc;
      }
      refOutputs.push(
        `[引用] ${refDoc?.title || '未知文档'} (${refDoc?.docType ?? '未知'}) — ${ref.refStage} 阶段:\n${refStr}`
      );
      }
    }
  }

  return { profile, history, priorOutputs: priorParts.join('\n\n'), refOutputs, targetNodeIds: targetNodeIds || undefined };
}
