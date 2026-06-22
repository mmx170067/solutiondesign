import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';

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

const dbDir = path.join(config.dataDir, 'db');
fs.mkdirSync(dbDir, { recursive: true });

const dbPath = path.join(dbDir, 'solutiondesign.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT,
      passwordHash TEXT NOT NULL,
      isAdmin INTEGER DEFAULT 0,
      createdAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      ownerId TEXT NOT NULL,
      profile TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (ownerId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS project_documents (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      docType TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      parentId TEXT,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (parentId) REFERENCES project_documents(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS stage_outputs (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      stage TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      output TEXT NOT NULL,
      parentVersionId TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS document_refs (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      refDocumentId TEXT NOT NULL,
      refStage TEXT,
      refVersion INTEGER,
      note TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE,
      FOREIGN KEY (refDocumentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exports (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT 'md',
      content TEXT NOT NULL,
      version INTEGER NOT NULL,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT,
      updatedAt INTEGER NOT NULL,
      UNIQUE(userId, key),
      FOREIGN KEY (userId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS stage_locks (
      documentId TEXT NOT NULL,
      stage TEXT NOT NULL,
      locked INTEGER NOT NULL DEFAULT 0,
      updatedAt INTEGER NOT NULL,
      PRIMARY KEY (documentId, stage),
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS node_completions (
      documentId TEXT NOT NULL,
      stage TEXT NOT NULL,
      nodeId TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      updatedAt INTEGER NOT NULL,
      PRIMARY KEY (documentId, stage, nodeId),
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_project_docs ON project_documents(projectId);
    CREATE INDEX IF NOT EXISTS idx_stage_outputs_doc ON stage_outputs(documentId, stage);
    CREATE INDEX IF NOT EXISTS idx_chat_doc_stage ON chat_history(documentId, stage);
    CREATE TABLE IF NOT EXISTS slide_masters (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '默认母版',
      referenceImage TEXT,
      extractedParams TEXT NOT NULL DEFAULT '{}',
      isDefault INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS generated_images (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      slideIndex INTEGER NOT NULL,
      elementIndex INTEGER,
      imagePath TEXT NOT NULL,
      prompt TEXT NOT NULL DEFAULT '',
      revisedPrompt TEXT DEFAULT '',
      params TEXT NOT NULL DEFAULT '{}',
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_slide_settings (
      projectId TEXT PRIMARY KEY,
      activeMasterId TEXT,
      aspectRatio TEXT NOT NULL DEFAULT '16:9',
      globalElements TEXT NOT NULL DEFAULT '[]',
      defaultBackground TEXT,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ppt_tasks (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      slideIndex INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      rawResult TEXT,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS psd_tasks (
      id TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      slideIndex INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      rawResult TEXT,
      FOREIGN KEY (documentId) REFERENCES project_documents(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_generated_images_doc ON generated_images(documentId);
    CREATE INDEX IF NOT EXISTS idx_slide_masters_project ON slide_masters(projectId);
    CREATE INDEX IF NOT EXISTS idx_doc_refs ON document_refs(documentId);
    CREATE INDEX IF NOT EXISTS idx_exports_doc ON exports(documentId);
    CREATE INDEX IF NOT EXISTS idx_slide_settings_project ON project_slide_settings(projectId);
  `);

  // 迁移：为现有表增加 parentId 列（已存在则静默跳过）
  try { db.exec('ALTER TABLE project_documents ADD COLUMN parentId TEXT REFERENCES project_documents(id) ON DELETE SET NULL'); } catch (e: any) {
    if (!e.message?.includes('duplicate column')) throw e;
  }

  // 迁移：isDefault 列
  try { db.exec('ALTER TABLE slide_masters ADD COLUMN isDefault INTEGER NOT NULL DEFAULT 0'); } catch (e: any) {
    if (!e.message?.includes('duplicate column')) throw e;
  }

  // 单独创建 parentId 索引（必须在列存在之后）
  db.exec('CREATE INDEX IF NOT EXISTS idx_project_docs_parent ON project_documents(parentId)');

  // 清理旧表
  for (const t of ['snapshots', 'knowledge_chunks', 'knowledge_index', 'templates', 'fragments', 'assets']) {
    db.exec(`DROP TABLE IF EXISTS ${t}`);
  }
  db.exec('DROP TABLE IF EXISTS documents');
  try { db.exec('ALTER TABLE projects DROP COLUMN refImage'); } catch (e: any) {
    if (!e.message?.includes('no such column') && !e.message?.includes('not found')) throw e;
  }
  try { db.exec('DROP INDEX IF EXISTS idx_chat_project_stage'); } catch {}
  try { db.exec('DROP INDEX IF EXISTS idx_stage_outputs_project'); } catch {}
}

export default db;
