import { getRuntimeConfig } from '../config-runtime.js';

interface PptCreateParams {
  prompt: string;
  base64Images?: string[];
}

interface PptTask {
  taskId: string;
  status: 'queued' | 'running' | 'success' | 'error';
  kind: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
  result?: {
    primary_url: string;
    zip_url: string;
  };
}

function stripVersionPath(url: string): string {
  return url.replace(/\/v1\/?$/, '').replace(/\/$/, '');
}

function getBaseUrl(userId?: string): string {
  const cfg = getRuntimeConfig(userId);
  return stripVersionPath(cfg.editableFileBaseUrl);
}

function getApiKey(userId?: string): string {
  const cfg = getRuntimeConfig(userId);
  return cfg.editableFileApiKey;
}

const headers = (userId?: string) => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${getApiKey(userId)}`,
});

export async function createPptTask(params: PptCreateParams, userId?: string): Promise<PptTask> {
  const baseUrl = getBaseUrl(userId);
  const body: any = { prompt: params.prompt };
  if (params.base64Images?.length) {
    body.base64_images = params.base64Images;
  }
  const res = await fetch(`${baseUrl}/v1/ppt/generations`, {
    method: 'POST',
    headers: headers(userId),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`PPT 创建失败 (${res.status}): ${errBody}`);
  }
  return res.json();
}

export async function pollPptTask(taskId: string, userId?: string): Promise<PptTask> {
  const baseUrl = getBaseUrl(userId);
  const res = await fetch(`${baseUrl}/v1/editable-file-tasks?ids=${encodeURIComponent(taskId)}`, {
    headers: headers(userId),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`PPT 状态查询失败 (${res.status}): ${errBody}`);
  }
  const data = await res.json();
  const task = data.items?.[0];
  if (!task) throw new Error(`任务 ${taskId} 未找到`);
  return task;
}
