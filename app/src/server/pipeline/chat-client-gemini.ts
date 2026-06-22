import { getRuntimeConfig } from '../config-runtime.js';
import { buildWebSearchContext } from './web-search.js';
import { addLog, updateLog } from './debug-logger.js';

function estimateTokens(text: string): number {
  return Math.ceil(text.length * 0.6);
}

function truncateMessages(messages: { role: string; content: string }[], maxContextTokens: number): { role: string; content: string }[] {
  const protectedMsgs = messages.filter(m => m.role === 'system' && m.content.includes('前置阶段产出'));
  const protectedTokens = protectedMsgs.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);
  let remaining = maxContextTokens - protectedTokens;
  if (remaining < 0) remaining = 0;
  const result: { role: string; content: string }[] = [...protectedMsgs];
  for (let i = messages.length - 1; i >= 0; i--) {
    if (protectedMsgs.includes(messages[i])) continue;
    const tokens = estimateTokens(messages[i].content) + 4;
    if (remaining - tokens < 0 && result.length > protectedMsgs.length) break;
    remaining -= tokens;
    result.splice(protectedMsgs.length, 0, messages[i]);
  }
  if (messages.length > 0 && messages[0].role === 'system' && !result.includes(messages[0])) {
    const sysTokens = estimateTokens(messages[0].content) + 4;
    if (remaining >= sysTokens) result.splice(0, 0, messages[0]);
  }
  return result;
}

function toGeminiMessages(messages: { role: string; content: string }[]): { systemInstruction?: { parts: { text: string }[] }; contents: { role: string; parts: { text: string }[] }[] } {
  const systemMsgs = messages.filter(m => m.role === 'system');
  const systemInstruction = systemMsgs.length > 0
    ? { parts: systemMsgs.map(m => ({ text: m.content })) }
    : undefined;

  const nonSystem = messages.filter(m => m.role === 'user' || m.role === 'assistant');

  // Merge consecutive same-role messages (Gemini API requirement)
  const merged: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
  for (const m of nonSystem) {
    const geminiRole = m.role === 'assistant' ? 'model' as const : 'user' as const;
    const last = merged[merged.length - 1];
    if (last && last.role === geminiRole) {
      last.parts.push({ text: m.content });
    } else {
      merged.push({ role: geminiRole, parts: [{ text: m.content }] });
    }
  }

  return { systemInstruction, contents: merged };
}

const GEMINI_STREAM_URL = (baseUrl: string, model: string) =>
  `${baseUrl.replace(/\/$/, '')}/models/${model}:streamGenerateContent?alt=sse`;

const GEMINI_CHAT_URL = (baseUrl: string, model: string) =>
  `${baseUrl.replace(/\/$/, '')}/models/${model}:generateContent`;

async function geminiFetch(baseUrl: string, apiKey: string, model: string, body: any, signal?: AbortSignal): Promise<Response> {
  const url = `${baseUrl.replace(/\/$/, '')}/models/${model}:generateContent`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
  return fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
}

function extractJSON(content: string): any {
  try { return JSON.parse(content); } catch {}
  const codeBlock = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) { try { return JSON.parse(codeBlock[1].trim()); } catch {} }
  const braceMatch = content.match(/\{[\s\S]*\}/);
  if (braceMatch) { try { return JSON.parse(braceMatch[0]); } catch {} }
  throw new Error(`无法从 Gemini 响应中提取 JSON:\n${content.slice(0, 200)}`);
}

function schemaToPrompt(schema: any): string {
  const props = schema.schema?.properties || schema.properties || {};
  const required = schema.schema?.required || schema.required || [];
  const lines: string[] = ['必须输出合法的 JSON 对象，遵循以下结构：'];
  for (const [key, val] of Object.entries<any>(props)) {
    const isRequired = required.includes(key) ? '(必填)' : '(可选)';
    const desc = val.description ? ` — ${val.description}` : '';
    const typeInfo = val.type === 'array' ? `${val.type}[${val.items?.type || 'object'}]` : val.type;
    lines.push(`  "${key}": ${typeInfo} ${isRequired}${desc}`);
    if (val.items?.enum) lines.push(`      可选值: ${val.items.enum.join(', ')}`);
    if (val.enum) lines.push(`      可选值: ${val.enum.join(', ')}`);
    if (val.type === 'object' && val.properties) {
      const subRequired = val.required || [];
      for (const [sk, sv] of Object.entries<any>(val.properties)) {
        const sr = subRequired.includes(sk) ? '(必填)' : '(可选)';
        lines.push(`    "${sk}": ${sv.type} ${sr}${sv.description ? ` — ${sv.description}` : ''}`);
      }
    }
    if (val.type === 'array' && val.items?.type === 'object' && val.items?.properties) {
      const itemRequired = val.items.required || [];
      for (const [sk, sv] of Object.entries<any>(val.items.properties)) {
        const sr = itemRequired.includes(sk) ? '(必填)' : '(可选)';
        const typeInfo2 = sv.type === 'array' ? `array[${sv.items?.type || 'object'}]` : sv.type;
        lines.push(`    "${sk}": ${typeInfo2} ${sr}${sv.description ? ` — ${sv.description}` : ''}`);
        if (sv.enum) lines.push(`      可选值: ${sv.enum.join(', ')}`);
      }
    }
  }
  lines.push('\n只输出 JSON，不要包含任何其他文字、解释或对话。');
  return lines.join('\n');
}

function validateOutput(output: any, schemaObj: any): string[] {
  const missing: string[] = [];
  const schema = schemaObj?.schema;
  if (!schema || !schema.required) return missing;
  for (const field of schema.required) {
    const val = output[field];
    if (val === undefined || val === null) missing.push(field);
    else if (Array.isArray(val) && val.length === 0) missing.push(field);
  }
  return missing;
}

function convertSchemaToGemini(schemaObj: any): any {
  if (!schemaObj?.schema) return undefined;
  const s = schemaObj.schema;
  const required = s.required || [];

  function convertProperty(key: string, prop: any, isRequired: boolean): any {
    if (prop.type === 'object' && prop.properties) {
      const subRequired = prop.required || [];
      const subProps: Record<string, any> = {};
      for (const [sk, sv] of Object.entries<any>(prop.properties)) {
        subProps[sk] = convertProperty(sk, sv, (subRequired.includes(sk)));
      }
      return { type: 'object', properties: subProps, propertyOrdering: Object.keys(prop.properties), required: subRequired };
    }
    if (prop.type === 'array' && prop.items?.type === 'object' && prop.items?.properties) {
      const itemRequired = prop.items.required || [];
      const itemProps: Record<string, any> = {};
      for (const [sk, sv] of Object.entries<any>(prop.items.properties)) {
        itemProps[sk] = convertProperty(sk, sv, (itemRequired.includes(sk)));
      }
      return { type: 'array', items: { type: 'object', properties: itemProps, propertyOrdering: Object.keys(prop.items.properties), required: itemRequired } };
    }
    if (prop.type === 'array' && prop.items?.enum) {
      return { type: 'string', enum: prop.items.enum };
    }
    if (prop.enum) {
      return { type: prop.type || 'string', enum: prop.enum, description: prop.description || '' };
    }
    return { type: prop.type || 'string', description: prop.description || '' };
  }

  const properties: Record<string, any> = {};
  for (const [key, val] of Object.entries<any>(s.properties)) {
    properties[key] = convertProperty(key, val, required.includes(key));
  }

  return {
    type: 'object',
    properties,
    propertyOrdering: Object.keys(s.properties),
    required,
  };
}

function buildGeminiStructuredRequest(schemaObj: any): { responseMimeType: string; responseSchema?: any } {
  const config: any = { responseMimeType: 'application/json' };
  const geminiSchema = convertSchemaToGemini(schemaObj);
  if (geminiSchema) {
    config.responseSchema = geminiSchema;
  }
  return config;
}

async function doGeminiCall(
  cfg: ReturnType<typeof getRuntimeConfig>,
  model: string,
  msgs: { role: string; content: string }[],
  schemaObj?: any,
  existingLogId?: string,
): Promise<any> {
  const baseUrl = cfg.openaiBaseUrl || cfg.imageBaseUrl;
  const apiKey = cfg.openaiApiKey || cfg.imageApiKey;
  const logId = existingLogId || addLog({ action: 'structured', status: 'pending', messages: msgs, model, provider: 'gemini' });
  const startTime = Date.now();
  const tiers: { tier: number; status: string; error?: string }[] = [];

  const { systemInstruction, contents } = toGeminiMessages(msgs);

  // Tier 1: JSON mode with responseSchema
  if (schemaObj?.schema) {
    try {
      const geminiConfig = buildGeminiStructuredRequest(schemaObj);
      const body: any = { contents, generationConfig: { temperature: 0.3, maxOutputTokens: cfg.maxTokens, ...geminiConfig } };
      if (systemInstruction) body.systemInstruction = systemInstruction;

      const response = await geminiFetch(baseUrl, apiKey, model, body);
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Gemini API (JSON schema): ${response.status} ${errText.slice(0, 200)}`);
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
      if (!text) throw new Error('Gemini 返回内容为空');

      const parsed = extractJSON(text);
      const missing = validateOutput(parsed, schemaObj);
      if (missing.length > 0) {
        tiers.push({ tier: 1, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
        throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
      }
      tiers.push({ tier: 1, status: 'success' });
      updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
      return parsed;
    } catch (e: any) {
      tiers.push({ tier: 1, status: 'error', error: e.message });
    }
  }

  // Tier 2: JSON mode without schema (text prompt guidance)
  const enhancedMsgs = schemaObj?.schema
    ? [...msgs, { role: 'system', content: schemaToPrompt(schemaObj) }]
    : msgs;
  const { systemInstruction: si2, contents: c2 } = toGeminiMessages(enhancedMsgs);

  try {
    const body: any = { contents: c2, generationConfig: { temperature: 0.3, maxOutputTokens: cfg.maxTokens, responseMimeType: 'application/json' } };
    if (si2) body.systemInstruction = si2;

    const response = await geminiFetch(baseUrl, apiKey, model, body);
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gemini API (JSON): ${response.status} ${errText.slice(0, 200)}`);
    }
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
    if (!text) throw new Error('Gemini 返回内容为空');

    const parsed = extractJSON(text);
    const missing = validateOutput(parsed, schemaObj);
    if (missing.length > 0) {
      tiers.push({ tier: 2, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
      throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
    }
    tiers.push({ tier: 2, status: 'success' });
    updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
    return parsed;
  } catch (e: any) {
    tiers.push({ tier: 2, status: 'error', error: e.message });
  }

  // Tier 3: plain text, JSON extraction
  const { systemInstruction: si3, contents: c3 } = toGeminiMessages([...msgs, { role: 'system', content: '请只输出 JSON，不要对话、不要解释、不要任何前缀。' }]);
  try {
    const body: any = { contents: c3, generationConfig: { temperature: 0.3, maxOutputTokens: cfg.maxTokens } };
    if (si3) body.systemInstruction = si3;

    const response = await geminiFetch(baseUrl, apiKey, model, body);
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gemini API (plain): ${response.status} ${errText.slice(0, 200)}`);
    }
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
    if (!text) throw new Error('Gemini 降级后返回内容仍为空');

    const parsed = extractJSON(text);
    const missing = validateOutput(parsed, schemaObj);
    if (missing.length > 0) {
      tiers.push({ tier: 3, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
      updateLog(logId, { status: 'error', error: `缺少必填字段: ${missing.join(', ')}`, tiers, durationMs: Date.now() - startTime });
      throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
    }
    tiers.push({ tier: 3, status: 'success' });
    updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
    return parsed;
  } catch (e: any) {
    updateLog(logId, { status: 'error', error: e.message, tiers, durationMs: Date.now() - startTime });
    throw e;
  }
}

export async function* chatStream(messages: { role: string; content: string }[], userId?: string): AsyncGenerator<string> {
  const cfg = getRuntimeConfig(userId);
  const model = cfg.chatModel;
  const baseUrl = cfg.openaiBaseUrl || cfg.imageBaseUrl;
  const apiKey = cfg.openaiApiKey || cfg.imageApiKey;

  let finalMessages = messages;
  if (cfg.enableWebSearch) {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content;
    if (lastUserMsg) {
      const webCtx = await buildWebSearchContext(lastUserMsg);
      if (webCtx) {
        finalMessages = [
          ...messages.slice(0, -1),
          { role: 'system', content: webCtx },
          ...messages.slice(-1),
        ];
      }
    }
  }

  finalMessages = truncateMessages(finalMessages, cfg.contextWindow);

  const logId = addLog({ action: 'chat_stream', status: 'pending', messages: finalMessages, model, provider: 'gemini' });
  const startTime = Date.now();

  const { systemInstruction, contents } = toGeminiMessages(finalMessages);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  let fullContent = '';
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  try {
    const url = `${baseUrl.replace(/\/$/, '')}/models/${model}:streamGenerateContent?alt=sse`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

    const body: any = { contents, generationConfig: { temperature: 0.7, maxOutputTokens: cfg.maxTokens } };
    if (systemInstruction) body.systemInstruction = systemInstruction;

    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gemini stream API: ${response.status} ${errText.slice(0, 200)}`);
    }

    reader = response.body?.getReader() ?? null;
    if (!reader) throw new Error('Gemini stream 无响应体');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr || jsonStr === '[DONE]') continue;
        try {
          const chunk = JSON.parse(jsonStr);
          const text = chunk?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') || '';
          if (text) {
            fullContent += text;
            yield text;
          }
        } catch { /* skip malformed SSE chunks */ }
      }
    }

    updateLog(logId, { status: 'success', response: fullContent, durationMs: Date.now() - startTime });
  } catch (e: any) {
    clearTimeout(timeout);
    const isTimeout = e.name === 'AbortError';
    updateLog(logId, { status: isTimeout ? 'timeout' : 'error', error: e.message, durationMs: Date.now() - startTime });
    console.error('[Gemini chatStream] Error:', e.message);
    throw e;
  } finally {
    if (reader) { try { reader.releaseLock(); } catch {} }
    clearTimeout(timeout);
    try { controller.abort(); } catch {}
  }
}

export async function chatStructured(messages: { role: string; content: string }[], schema: any, userId?: string): Promise<any> {
  const cfg = getRuntimeConfig(userId);
  const model = cfg.chatModel;

  let finalMessages = messages;
  if (cfg.enableWebSearch) {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user')?.content;
    if (lastUserMsg) {
      const webCtx = await buildWebSearchContext(lastUserMsg);
      if (webCtx) {
        finalMessages = [
          ...messages.slice(0, -1),
          { role: 'system', content: webCtx },
          ...messages.slice(-1),
        ];
      }
    }
  }

  const truncated = truncateMessages(finalMessages, cfg.contextWindow);

  const logId = addLog({ action: 'structured', status: 'pending', messages: truncated, model, provider: 'gemini' });

  try {
    return await doGeminiCall(cfg, model, truncated, schema, logId);
  } catch (e: any) {
    console.error('[Gemini chatStructured] First attempt failed:', e.message);
    updateLog(logId, { error: `首次调用失败: ${e.message}` });
    const retryMsgs = [
      ...truncated,
      { role: 'system', content: `上次输出格式有误: ${e.message}。只输出合法 JSON，不要任何其他内容。` },
    ];
    const retryLogId = addLog({ action: 'structured_retry', status: 'pending', messages: retryMsgs, model, provider: 'gemini' });
    try {
      return await doGeminiCall(cfg, model, retryMsgs, schema, retryLogId);
    } catch (e2: any) {
      throw e2;
    }
  }
}
