import { v4 as uuid } from 'uuid';

export interface DebugLogEntry {
  id: string;
  timestamp: string;
  action: 'chat_stream' | 'structured' | 'structured_retry' | 'regenerate';
  documentId?: string;
  stage?: string;
  model?: string;
  provider?: string;
  status: 'pending' | 'success' | 'error' | 'timeout';
  messages: { role: string; content: string }[];
  response?: any;
  error?: string;
  durationMs?: number;
  tiers?: { tier: number; status: string; error?: string }[];
}

const MAX_ENTRIES = 200;
const logs: DebugLogEntry[] = [];

export function addLog(entry: Omit<DebugLogEntry, 'id' | 'timestamp'>): string {
  const id = uuid();
  logs.push({ id, timestamp: new Date().toISOString(), ...entry });
  while (logs.length > MAX_ENTRIES) logs.shift();
  return id;
}

export function updateLog(id: string, updates: Partial<DebugLogEntry>): void {
  const entry = logs.find(l => l.id === id);
  if (entry) Object.assign(entry, updates);
}

export function getLogs(limit = 50): DebugLogEntry[] {
  return logs.slice(-limit).reverse();
}

export function getLog(id: string): DebugLogEntry | undefined {
  return logs.find(l => l.id === id);
}

export function clearLogs(): void {
  logs.length = 0;
}
