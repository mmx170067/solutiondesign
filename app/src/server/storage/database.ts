import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';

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
      stylePack TEXT,
      templateId TEXT,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (ownerId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS documents (
      projectId TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      version INTEGER DEFAULT 1,
      updatedAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      stage TEXT NOT NULL,
      document TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      source TEXT NOT NULL,
      content TEXT NOT NULL,
      keywords TEXT,
      entities TEXT,
      position INTEGER DEFAULT 0,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS knowledge_index (
      keyword TEXT NOT NULL,
      chunkId TEXT NOT NULL,
      projectId TEXT NOT NULL,
      PRIMARY KEY (keyword, chunkId),
      FOREIGN KEY (chunkId) REFERENCES knowledge_chunks(id)
    );

    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT,
      prompt TEXT,
      base64 TEXT,
      thumbnail TEXT,
      tags TEXT,
      metadata TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      ownerId TEXT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      filePath TEXT NOT NULL,
      parsedData TEXT,
      grading TEXT,
      isBuiltIn INTEGER DEFAULT 0,
      createdAt INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      metadata TEXT,
      createdAt INTEGER NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE INDEX IF NOT EXISTS idx_knowledge_project ON knowledge_chunks(projectId);
    CREATE INDEX IF NOT EXISTS idx_knowledge_keyword ON knowledge_index(keyword);
    CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(projectId);
    CREATE INDEX IF NOT EXISTS idx_chat_project ON chat_history(projectId);
    CREATE INDEX IF NOT EXISTS idx_snapshots_project ON snapshots(projectId);
    CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(ownerId);

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      key TEXT NOT NULL,
      value TEXT,
      updatedAt INTEGER NOT NULL,
      UNIQUE(userId, key),
      FOREIGN KEY (userId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS stage_outputs (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      stage TEXT NOT NULL,
      output TEXT NOT NULL,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      UNIQUE(projectId, stage),
      FOREIGN KEY (projectId) REFERENCES projects(id)
    );

    CREATE INDEX IF NOT EXISTS idx_stage_outputs_project ON stage_outputs(projectId);

    CREATE TABLE IF NOT EXISTS fragments (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      language TEXT NOT NULL DEFAULT 'zh',
      createdAt INTEGER NOT NULL
    );
  `);
}

export default db;
