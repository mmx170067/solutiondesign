import type { ContextBundle } from '@solutiondesign/shared';
import { db } from '../storage/database.js';

export async function buildContext(projectId: string, stage: string): Promise<ContextBundle> {
  // 1. 项目画像
  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
  const profile = projectRow ? JSON.parse(projectRow.profile) : null;

  // 2. 风格包
  const stylePack = projectRow?.stylePack ? JSON.parse(projectRow.stylePack) : null;

  // 3. 当前文档
  const docRow = db.prepare('SELECT content FROM documents WHERE projectId = ?').get(projectId) as any;
  const document = docRow ? JSON.parse(docRow.content) : null;

  // 4. 最近聊天历史（最近 10 条）
  const historyRows = db.prepare(
    `SELECT role, content FROM chat_history WHERE projectId = ? ORDER BY createdAt DESC LIMIT 10`
  ).all(projectId) as any[];
  const history = historyRows.reverse();

  // 5. 知识库检索（基于当前阶段的关键词）
  const stageKeywords = extractStageKeywords(stage);
  let knowledge: any[] = [];
  if (stageKeywords.length > 0) {
    const placeholders = [projectId, ...stageKeywords];
    const query = `
      SELECT DISTINCT kc.* FROM knowledge_chunks kc
      JOIN knowledge_index ki ON ki.chunkId = kc.id
      WHERE kc.projectId = ? AND ki.keyword IN (${stageKeywords.map(() => '?').join(',')})
      LIMIT 15
    `;
    knowledge = db.prepare(query).all(...placeholders) as any[];
  }

  // 6. 如果知识不足，尝试用文档内容关键词补充
  if (knowledge.length < 3 && document) {
    const docText = JSON.stringify(document);
    const words = docText.match(/[\u4e00-\u9fa5]{2,6}/g) || [];
    const topWords = [...new Set(words)].slice(0, 10);
    if (topWords.length > 0) {
      const placeholders = [projectId, ...topWords];
      const query = `
        SELECT DISTINCT kc.* FROM knowledge_chunks kc
        JOIN knowledge_index ki ON ki.chunkId = kc.id
        WHERE kc.projectId = ? AND ki.keyword IN (${topWords.map(() => '?').join(',')})
        LIMIT 10
      `;
      knowledge = db.prepare(query).all(...placeholders) as any[];
    }
  }

  return { profile, stylePack, document, history, knowledge, totalTokens: 0 };
}

function extractStageKeywords(stage: string): string[] {
  const stageKeywordMap: Record<string, string[]> = {
    ideation: ['需求', '背景', '目标', '痛点', '约束', 'scope'],
    outline: ['大纲', '结构', '章节', '框架', '目录', 'outline', 'structure'],
    content: ['内容', '文档', '方案', '设计', '实施', '细节'],
    prompts: ['图片', '图像', 'prompt', '视觉', '风格', '配色'],
    images: ['图片', '图像', '生成', '风格'],
    render: ['排版', '格式', '导出', '模板', '样式'],
  };
  return stageKeywordMap[stage] || [];
}
