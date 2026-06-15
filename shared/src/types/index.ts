export const DOC_TYPES = [
  'visit_report', 'opportunity_assessment', 'solution_concept', 'bidding',
  'presentation_script', 'clarification_letter', 'quotation',
  'detailed_design', 'implementation_plan', 'acceptance_report',
  'project_initiation', 'project_summary', 'feasibility_report',
  'ops_manual', 'emergency_plan',
] as const;
export type DocType = typeof DOC_TYPES[number];

export const DOC_CATEGORIES: Record<string, DocType[]> = {
  sales: ['visit_report', 'opportunity_assessment', 'solution_concept', 'bidding', 'presentation_script', 'clarification_letter', 'quotation'],
  tech: ['detailed_design', 'implementation_plan', 'acceptance_report'],
  project: ['project_initiation', 'project_summary', 'feasibility_report'],
  ops: ['ops_manual', 'emergency_plan'],
};

export const STAGES = ['ideation', 'outline', 'content', 'prompts', 'export'] as const;
export type Stage = typeof STAGES[number];

export type Language = 'zh' | 'en' | 'bilingual';

export interface User {
  id: string;
  username: string;
  email?: string;
  isAdmin: boolean;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  ownerId: string;
  profile: any;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  docType: DocType;
  title: string;
  status: string;
  parentId?: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  documentId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  stage: Stage | '';
  createdAt: number;
}

export interface StageOutput {
  id: string;
  documentId: string;
  stage: Stage;
  version: number;
  output: any;
  parentVersionId: string | null;
  createdAt: number;
}

export interface DocumentRef {
  id: string;
  documentId: string;
  refDocumentId: string;
  refStage?: Stage;
  refVersion?: number;
  note?: string;
  createdAt: number;
}

export interface Export {
  id: string;
  documentId: string;
  format: string;
  content: string;
  version: number;
  createdAt: number;
}

export interface ImagePrompt {
  nodeId: string;
  title: string;
  zh: { prompt: string; subject?: string; scene?: string; style?: string };
  en: { prompt: string; subject?: string; scene?: string; style?: string };
  aspectRatio?: string;
  quality?: 'low' | 'medium' | 'high';
  useCase?: string;
}

/** @deprecated 内容阶段已改为纯 Markdown，不再使用结构化区块 */
export type ContentBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][]; caption?: string }
  | { type: 'callout'; text: string; variant?: 'info' | 'warning' | 'success' }
  | { type: 'code'; language: string; code: string }
  | { type: 'placeholder'; text: string };
