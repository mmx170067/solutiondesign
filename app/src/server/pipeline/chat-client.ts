import OpenAI from 'openai';
import { getRuntimeConfig } from '../config-runtime.js';

function createClient(userId?: string) {
  const cfg = getRuntimeConfig(userId);
  return { client: new OpenAI({ baseURL: cfg.openaiBaseUrl, apiKey: cfg.openaiApiKey }), model: cfg.chatModel };
}

export async function* chatStream(messages: { role: string; content: string }[], userId?: string): AsyncGenerator<string> {
  const { client, model } = createClient(userId);
  try {
    const stream = await client.chat.completions.create({
      model,
      messages: messages as any,
      stream: true,
      temperature: 0.7,
    });
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) yield content;
    }
  } catch (e: any) {
    console.error('[chatStream] Error:', e.message);
    throw e;
  }
}

// 将 JSON Schema 转为人类可读的指令文本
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

// 从 LLM 响应中提取 JSON
function extractJSON(content: string): any {
  try { return JSON.parse(content); } catch {}
  const codeBlock = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) { try { return JSON.parse(codeBlock[1].trim()); } catch {} }
  const braceMatch = content.match(/\{[\s\S]*\}/);
  if (braceMatch) { try { return JSON.parse(braceMatch[0]); } catch {} }
  throw new Error(`无法从响应中提取 JSON:\n${content.slice(0, 200)}`);
}

async function doCall(client: OpenAI, model: string, msgs: any[], temp: number) {
  try {
    const response = await client.chat.completions.create({
      model,
      messages: msgs,
      response_format: { type: 'json_object' },
      temperature: temp,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('返回内容为空');
    return extractJSON(content);
  } catch (e: any) {
    console.warn('[chatStructured] json_object failed, falling back:', e.message);
    const response = await client.chat.completions.create({
      model,
      messages: [...msgs, { role: 'system', content: '请只输出 JSON，不要对话、不要解释、不要任何前缀。' }],
      temperature: temp,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('降级后返回内容仍为空');
    return extractJSON(content);
  }
}

export async function chatStructured(messages: { role: string; content: string }[], schema: any, userId?: string): Promise<any> {
  const { client, model } = createClient(userId);

  const schemaInstructions = schemaToPrompt(schema);
  const lastSystemIdx = [...messages].reverse().findIndex(m => m.role === 'system');
  const messagesWithSchema = messages.map((m, i) => {
    if (i === messages.length - 1 - lastSystemIdx) {
      return { ...m, content: m.content + '\n\n' + schemaInstructions };
    }
    return m;
  });

  try {
    return await doCall(client, model, messagesWithSchema, 0.3);
  } catch (e: any) {
    console.error('[chatStructured] First attempt failed:', e.message);
    const retryMsgs = [
      ...messagesWithSchema,
      { role: 'system', content: `上次输出格式有误: ${e.message}。只输出合法 JSON，不要任何其他内容。` },
    ];
    return await doCall(client, model, retryMsgs, 0.2);
  }
}
