import OpenAI from 'openai';
import { config } from '../config.js';

const client = new OpenAI({
  baseURL: config.openai.baseURL,
  apiKey: config.openai.apiKey,
});

export async function* chatStream(messages: { role: string; content: string }[]): AsyncGenerator<string> {
  try {
    const stream = await client.chat.completions.create({
      model: config.openai.chatModel,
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

export async function chatStructured(messages: { role: string; content: string }[], schema: any): Promise<any> {
  try {
    const response = await client.chat.completions.create({
      model: config.openai.chatModel,
      messages: messages as any,
      response_format: { type: 'json_schema', json_schema: schema },
      temperature: 0.3,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('返回内容为空');
    return JSON.parse(content);
  } catch (e: any) {
    console.error('[chatStructured] Error:', e.message);
    // 重试一次
    const response = await client.chat.completions.create({
      model: config.openai.chatModel,
      messages: [
        ...messages,
        { role: 'system', content: '上次输出格式有误，请严格按 JSON Schema 输出。' },
      ] as any,
      response_format: { type: 'json_schema', json_schema: schema },
      temperature: 0.2,
    });
    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('重试后返回内容仍为空');
    return JSON.parse(content);
  }
}
