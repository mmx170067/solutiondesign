import type { JSONSchema7 } from 'json-schema';

export type SolutionType = 'architecture' | 'design' | 'network' | 'security' | 'presales' | 'postsales' | 'custom';
export type Audience = 'executive' | 'technical' | 'business' | 'mixed' | 'client' | 'internal';
export type ProjectPhase = 'concept' | 'proposal' | 'detailed' | 'final' | 'iteration';
export type Language = 'zh' | 'en' | 'bilingual';
export type DocType = 'proposal' | 'design' | 'test' | 'manual' | 'report' | 'plan' | 'contract' | 'analysis' | 'handbook' | 'review' | 'custom';
export type ExportFormat = 'pptx' | 'docx' | 'xlsx';
export type NodeType = 'chapter' | 'section' | 'content' | 'visual' | 'data' | 'comparison' | 'table' | 'gantt' | 'form';

export interface ProjectProfile {
  id: string;
  name: string;
  solutionType: SolutionType;
  audience: Audience;
  projectPhase: ProjectPhase;
  focus: string[];
  language: Language;
  templateId?: string;
  stylePackId?: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}

export interface UnifiedDocument {
  meta: DocumentMeta;
  structure: DocumentNode[];
  assets: AssetRef[];
  stylePack: UnifiedStylePack;
  version: number;
  updatedAt: number;
}

export interface DocumentMeta {
  title: string;
  author: string;
  date: string;
  version: number;
  language: Language;
  phase: string;
  docType: DocType;
}

export interface DocumentNode {
  id: string;
  type: NodeType;
  title: string;
  children: DocumentNode[];
  contentBlocks: ContentBlock[];
  renderHints: RenderHints;
  metadata: NodeMetadata;
}

export interface RenderHints {
  ppt: { slideType: string; layout: string; imageTextRatio: number };
  word: { headingLevel: 1 | 2 | 3 | 4 | 5 | 6; style: string; pageBreak: boolean; tocEntry: boolean };
  excel: { sheetName: string; tableConfig?: any; chartConfig?: any; ganttConfig?: any };
}

export interface NodeMetadata {
  phase: string;
  docType: string;
  confidence: number;
  needsReview: boolean;
  placeholders: Placeholder[];
}

export interface Placeholder {
  key: string;
  label: string;
  defaultValue?: string;
  filled: boolean;
}

export type ContentBlock =
  | { type: 'paragraph'; text: string; style?: string }
  | { type: 'bullets'; items: string[]; ordered?: boolean }
  | { type: 'table'; headers: string[]; rows: string[][]; caption?: string }
  | { type: 'image'; assetId: string; caption?: string; width?: number; base64?: string }
  | { type: 'callout'; text: string; variant: 'info' | 'warning' | 'success' | 'danger' }
  | { type: 'code'; language: string; code: string }
  | { type: 'placeholder'; key: string; label: string; defaultValue?: string }
  | { type: 'formula'; latex: string };

export interface AssetRef {
  assetId: string;
  usage: 'background' | 'inline' | 'icon' | 'chart';
}

export interface UnifiedStylePack {
  name: string;
  colors: StyleColors;
  fonts: StyleFonts;
  visualStyle: VisualStyleKeywords;
  layout: LayoutSpec;
  ppt: { masterMapping: Record<string, string> };
  word: { styleMapping: Record<string, any> };
  excel: { tableStyle: string; chartStyle: string; headerStyle: any };
}

export interface StyleColors {
  primary: string;
  secondary: string;
  background: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  semantic: { success: string; warning: string; danger: string; info: string };
}

export interface StyleFonts {
  zh: { heading: string; body: string; mono: string };
  en: { heading: string; body: string; mono: string };
}

export interface VisualStyleKeywords {
  keywords: string[];
  illustration: string;
  diagram: string;
  chart: string;
  icon: string;
  photography: string;
}

export interface LayoutSpec {
  margins: { top: number; right: number; bottom: number; left: number };
  grid: number;
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  textHierarchy: Record<string, number>;
}

export interface ParsedTemplate {
  type: string;
  layouts: any[];
  placeholders: any[];
  theme: any;
  fonts: any;
  warnings: string[];
  styles?: any[];
  sheets?: any[];
}

export interface TemplateGrading {
  level: 'perfect' | 'good' | 'fair' | 'basic';
  coverage: number;
  message: string;
  warnings: string[];
  degradations: string[];
}

export interface ExecutionPlan {
  planId: string;
  goal: string;
  tasks: TaskNode[];
  humanCheckpoints: string[];
}

export interface TaskNode {
  id: string;
  skill: string;
  params: Record<string, any>;
  dependsOn: string[];
  retryPolicy: { maxRetries: number; backoff: number };
}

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
  profile: ProjectProfile;
  stylePack?: UnifiedStylePack;
  templateId?: string;
  document?: UnifiedDocument;
  createdAt: number;
  updatedAt: number;
}

export interface KnowledgeChunk {
  id: string;
  projectId: string;
  source: string;
  content: string;
  keywords: string[];
  position: number;
  createdAt: number;
}

export interface ImagePrompt {
  nodeId: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio: string;
  textLayers: TextLayer[];
}

export interface TextLayer {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontFamily: string;
  fontSize: number;
  color: string;
  alignment: string;
}

export interface GenerationProgress {
  batchId: string;
  total: number;
  completed: number;
  status: 'running' | 'completed' | 'failed';
  results: { nodeId: string; assetId: string }[];
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: any;
  createdAt: number;
}

export interface ContextBundle {
  profile: ProjectProfile | null;
  stylePack: UnifiedStylePack | null;
  document: UnifiedDocument | null;
  history: { role: string; content: string }[];
  knowledge: KnowledgeChunk[];
  totalTokens: number;
}
