import OpenAI from 'openai';
import { getRuntimeConfig } from '../config-runtime.js';
import { buildWebSearchContext } from './web-search.js';
import { addLog, updateLog } from './debug-logger.js';

function createClient(userId?: string) {
  const cfg = getRuntimeConfig(userId);
  const client = new OpenAI({ baseURL: cfg.openaiBaseUrl, apiKey: cfg.openaiApiKey });
  (client as any).cfg = cfg;
  return { client, model: cfg.chatModel, cfg };
}

function estimateTokens(text: string): number {
  // 中文字符平均约 1.5 token/字，英文约 0.25 token/字符
  // 使用 0.6 系数（相当于 ~1.67 字/token）作为保守估算，避免中文上下文溢出
  return Math.ceil(text.length * 0.6);
}

function truncateMessages(messages: { role: string; content: string }[], maxContextTokens: number): { role: string; content: string }[] {
  // 找到并保护含有 "前置阶段产出" 的 system message
  const protectedMsgs = messages.filter(m => m.role === 'system' && m.content.includes('前置阶段产出'));
  const protectedTokens = protectedMsgs.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);

  let remaining = maxContextTokens - protectedTokens;
  if (remaining < 0) remaining = 0;

  const result: { role: string; content: string }[] = [...protectedMsgs];

  // 从后往前截取非保护消息
  for (let i = messages.length - 1; i >= 0; i--) {
    if (protectedMsgs.includes(messages[i])) continue;
    const tokens = estimateTokens(messages[i].content) + 4;
    if (remaining - tokens < 0 && result.length > protectedMsgs.length) break;
    remaining -= tokens;
    result.splice(protectedMsgs.length, 0, messages[i]);
  }

  // 确保第一条 system message（prompt）始终保留
  if (messages.length > 0 && messages[0].role === 'system' && !result.includes(messages[0])) {
    const sysTokens = estimateTokens(messages[0].content) + 4;
    if (remaining >= sysTokens) {
      result.splice(0, 0, messages[0]);
    }
  }

  return result;
}

export async function* chatStream(messages: { role: string; content: string }[], userId?: string): AsyncGenerator<string> {
  const { client, model, cfg } = createClient(userId);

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

  const logId = addLog({ action: 'chat_stream', status: 'pending', messages: finalMessages, model, provider: isOpenAIProvider(cfg.openaiBaseUrl) ? 'openai' : 'third-party' });
  const startTime = Date.now();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  let fullContent = '';
  try {
    const stream = await client.chat.completions.create({
      model,
      messages: finalMessages as any,
      stream: true,
      temperature: 0.7,
      max_tokens: cfg.maxTokens,
    }, { signal: controller.signal });
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        fullContent += content;
        yield content;
      }
    }
    updateLog(logId, { status: 'success', response: fullContent, durationMs: Date.now() - startTime });
  } catch (e: any) {
    const isTimeout = e.name === 'AbortError';
    updateLog(logId, { status: isTimeout ? 'timeout' : 'error', error: e.message, durationMs: Date.now() - startTime });
    console.error('[chatStream] Error:', e.message);
    throw e;
  } finally {
    clearTimeout(timeout);
    try { controller.abort(); } catch {}
  }
}

function schemaToPrompt(schema: any): string {
  const props = schema.schema?.properties || schema.properties || {};
  const required = schema.schema?.required || schema.required || [];
  const lines: string[] = ['必须输出合法的 JSON 对象，遵循以下结构：'];

  for (const [key, val] of Object.entries<any>(props)) {
    const isRequired = required.includes(key) ? '(必填)' : '(可选)';
    const desc = val.description ? ` — ${val.description}` : '';
    const typeInfo = val.type === 'array'
      ? `${val.type}[${val.items?.type || 'object'}]`
      : val.type;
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

function extractJSON(content: string): any {
  try { return JSON.parse(content); } catch {}
  const codeBlock = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) { try { return JSON.parse(codeBlock[1].trim()); } catch {} }
  const braceMatch = content.match(/\{[\s\S]*\}/);
  if (braceMatch) { try { return JSON.parse(braceMatch[0]); } catch {} }
  throw new Error(`无法从响应中提取 JSON:\n${content.slice(0, 200)}`);
}

function isOpenAIProvider(baseUrl: string): boolean {
  return baseUrl.includes('api.openai.com') || baseUrl.includes('api.azure.com');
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

async function doCall(client: OpenAI, model: string, msgs: any[], temp: number, maxTokens: number, schemaObj?: any, existingLogId?: string) {
  const cfg = (client as any).cfg as { openaiBaseUrl: string } | undefined;
  const isOpenAI = cfg ? isOpenAIProvider(cfg.openaiBaseUrl) : true;
  const provider = isOpenAI ? 'openai' : 'third-party';

  const logId = existingLogId || addLog({ action: 'structured', status: 'pending', messages: msgs, model, provider });
  const startTime = Date.now();
  const tiers: { tier: number; status: string; error?: string }[] = [];

  // 优先使用 json_schema 硬约束
  if (schemaObj?.schema) {
    try {
      const strict = schemaObj.strict !== false && isOpenAI;
      const response = await client.chat.completions.create({
        model,
        messages: msgs as any,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: schemaObj.name || 'structured_output',
            strict,
            schema: schemaObj.schema,
          },
        },
        temperature: temp,
        max_tokens: maxTokens,
      });
      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error('返回内容为空');
      const parsed = extractJSON(content);
      const missing = validateOutput(parsed, schemaObj);
      if (missing.length > 0) {
        tiers.push({ tier: 1, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
        console.warn(`[doCall] json_schema 输出缺少必填字段: ${missing.join(', ')}，将重试`);
        throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
      }
      tiers.push({ tier: 1, status: 'success' });
      updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
      return parsed;
    } catch (e: any) {
      tiers.push({ tier: 1, status: 'error', error: e.message });
      console.warn(`[doCall] json_schema 模式失败 (模型=${model}, provider=${provider}): ${e.message}，将降级到 json_object 模式`);
    }
  }

  // 降级：json_object 模式
  const enhancedMsgs = schemaObj?.schema
    ? [...msgs.slice(0, -1), { role: 'system', content: schemaToPrompt(schemaObj) }, ...msgs.slice(-1)]
    : msgs;

  try {
    const response = await client.chat.completions.create({
      model,
      messages: enhancedMsgs as any,
      response_format: { type: 'json_object' },
      temperature: temp,
      max_tokens: maxTokens,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('返回内容为空');
    console.log(`[doCall] json_object 原始响应 (前 200 字符): ${content.slice(0, 200)}`);
    const parsed = extractJSON(content);
    const missing = validateOutput(parsed, schemaObj);
    if (missing.length > 0) {
      tiers.push({ tier: 2, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
      console.warn(`[doCall] json_object 输出缺少必填字段: ${missing.join(', ')}，将降级到纯文本提取`);
      throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
    }
    tiers.push({ tier: 2, status: 'success' });
    updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
    return parsed;
  } catch (e: any) {
    tiers.push({ tier: 2, status: 'error', error: e.message });
    console.warn(`[doCall] json_object 模式失败: ${e.message}，将降级到纯文本提取`);
    const response = await client.chat.completions.create({
      model,
      messages: [...msgs, { role: 'system', content: '请只输出 JSON，不要对话、不要解释、不要任何前缀。' }],
      temperature: temp,
      max_tokens: maxTokens,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('降级后返回内容仍为空');
    console.log(`[doCall] 纯文本原始响应 (前 200 字符): ${content.slice(0, 200)}`);
    const parsed = extractJSON(content);
    const missing = validateOutput(parsed, schemaObj);
    if (missing.length > 0) {
      tiers.push({ tier: 3, status: 'fail', error: `缺少必填字段: ${missing.join(', ')}` });
      updateLog(logId, { status: 'error', error: `缺少必填字段: ${missing.join(', ')}`, tiers, durationMs: Date.now() - startTime });
      throw new Error(`输出缺少必填字段: ${missing.join(', ')}`);
    }
    tiers.push({ tier: 3, status: 'success' });
    updateLog(logId, { status: 'success', response: parsed, tiers, durationMs: Date.now() - startTime });
    return parsed;
  }
}

export async function chatStructured(messages: { role: string; content: string }[], schema: any, userId?: string): Promise<any> {
  const { client, model, cfg } = createClient(userId);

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

  const logId = addLog({ action: 'structured', status: 'pending', messages: truncated, model, provider: isOpenAIProvider(cfg.openaiBaseUrl) ? 'openai' : 'third-party' });

  try {
    const result = await doCall(client, model, truncated, 0.3, cfg.maxTokens, schema, logId);
    return result;
  } catch (e: any) {
    console.error('[chatStructured] First attempt failed:', e.message);
    updateLog(logId, { error: `首次调用失败: ${e.message}` });
    const retryMsgs = [
      ...truncated,
      { role: 'system', content: `上次输出格式有误: ${e.message}。只输出合法 JSON，不要任何其他内容。` },
    ];
    const retryLogId = addLog({ action: 'structured_retry', status: 'pending', messages: retryMsgs, model, provider: isOpenAIProvider(cfg.openaiBaseUrl) ? 'openai' : 'third-party' });
    try {
      const result = await doCall(client, model, retryMsgs, 0.3, cfg.maxTokens, schema, retryLogId);
      return result;
    } catch (e2: any) {
      throw e2;
    }
  }
}
