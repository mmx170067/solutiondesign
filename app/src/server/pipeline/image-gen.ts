import OpenAI from 'openai';
import { getRuntimeConfig } from '../config-runtime.js';

interface GenerateParams {
  prompt: string;
  negativePrompt?: string;
  size?: string;
  quality?: 'standard' | 'hd';
  style?: string;
  n?: number;
  aspectRatio?: string;
  resolution?: string;
}

interface EditParams {
  imageBase64: string;
  prompt: string;
  maskBase64?: string;
  size?: string;
  aspectRatio?: string;
  resolution?: string;
}

interface AnalyzeResult {
  colorScheme: {
    background: string;
    textColor: string;
    headingColor: string;
    accentColor: string;
    secondaryColor: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    headingSize: string;
    bodySize: string;
  };
  layout: {
    alignment: string;
    margins: string;
    contentStyle: string;
  };
  visualStyle: {
    style: string;
    cornerRadius: string;
    shadow: string;
  };
}

// ====== OpenAI implementation ======

function createImageClient(userId?: string) {
  const cfg = getRuntimeConfig(userId);
  const client = new OpenAI({
    baseURL: cfg.imageBaseUrl,
    apiKey: cfg.imageApiKey,
  });
  return { client, cfg };
}

async function generateImageOpenAI(params: GenerateParams, userId?: string) {
  const { client, cfg } = createImageClient(userId);
  const model = cfg.imageModel || undefined;

  const response = await client.images.generate({
    model,
    prompt: params.prompt,
    n: params.n || 1,
    size: params.size || cfg.imageSize,
    quality: params.quality || cfg.imageQuality,
    response_format: 'b64_json',
  });

  return {
    images: response.data.map(img => ({
      b64_json: img.b64_json,
      revisedPrompt: img.revised_prompt || '',
    })),
  };
}

async function editImageOpenAI(params: EditParams, userId?: string) {
  const { client, cfg } = createImageClient(userId);
  const model = cfg.imageModel || undefined;

  const imageBuffer = Buffer.from(params.imageBase64, 'base64');
  const imageFile = new File([imageBuffer], 'image.png', { type: 'image/png' });

  let maskFile: File | undefined;
  if (params.maskBase64) {
    const maskBuffer = Buffer.from(params.maskBase64, 'base64');
    maskFile = new File([maskBuffer], 'mask.png', { type: 'image/png' });
  }

  const response = await client.images.edit({
    model,
    image: imageFile,
    prompt: params.prompt,
    mask: maskFile,
    n: 1,
    size: params.size || cfg.imageSize,
    response_format: 'b64_json',
  });

  return {
    images: response.data.map(img => ({
      b64_json: img.b64_json,
      revisedPrompt: img.revised_prompt || '',
    })),
  };
}

// ====== Gemini implementation ======

function geminiHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['x-goog-api-key'] = apiKey;
  }
  return headers;
}

async function geminiFetchWithFallback(url: string, headers: Record<string, string>, body: string): Promise<Response> {
  let res = await fetch(url, { method: 'POST', headers, body });
  if (res.ok || res.status !== 404) return res;
  // 404 → 尝试 /v1 -> /v1beta 或反之
  const altUrl = url.includes('/v1beta/')
    ? url.replace('/v1beta/', '/v1/')
    : url.includes('/v1/')
      ? url.replace('/v1/', '/v1beta/')
      : null;
  if (altUrl) {
    console.log(`[Gemini] 404，降级尝试: ${altUrl}`);
    res = await fetch(altUrl, { method: 'POST', headers, body });
  }
  return res;
}

async function generateImageGemini(params: GenerateParams, cfg: ReturnType<typeof getRuntimeConfig>) {
  const modelId = cfg.imageModel || 'gemini-3.1-flash-image';
  const resolution = params.resolution || cfg.imageResolution || '2K';
  const aspectRatio = params.aspectRatio || cfg.imageAspectRatio || '16:9';
  const baseUrl = cfg.imageBaseUrl.replace(/\/$/, '');
  const url = `${baseUrl}/models/${modelId}:generateContent`;

  const reqBody = {
    contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
      imageConfig: { aspectRatio, imageSize: resolution },
    },
  };
  console.log(`[Gemini 生图] POST ${url}`);
  console.log('[Gemini 生图] REQ:', JSON.stringify(reqBody, null, 2).slice(0, 500));

  const res = await geminiFetchWithFallback(url, geminiHeaders(cfg.imageApiKey), JSON.stringify(reqBody));

  const respBody = await res.text().catch(() => '');
  console.log(`[Gemini 生图] RSP (${res.status}):`, respBody.slice(0, 500));

  if (!res.ok) {
    throw new Error(`Gemini 生图失败 (${res.status}): ${respBody}`);
  }

  const data = JSON.parse(respBody);
  const parts = data.candidates?.[0]?.content?.parts || [];

  const images: { b64_json: string; revisedPrompt: string }[] = [];
  let revisedText = '';

  for (const part of parts) {
    if (part.text) revisedText += part.text;
    if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith('image/')) {
      images.push({ b64_json: part.inlineData.data, revisedPrompt: revisedText.trim() });
      revisedText = '';
    }
  }

  if (images.length === 0) throw new Error('Gemini 未返回图片');

  return { images };
}

async function editImageGemini(params: EditParams, cfg: ReturnType<typeof getRuntimeConfig>) {
  const modelId = cfg.imageModel || 'gemini-3.1-flash-image';
  const resolution = params.resolution || cfg.imageResolution || '2K';
  const aspectRatio = params.aspectRatio || cfg.imageAspectRatio || '16:9';
  const baseUrl = cfg.imageBaseUrl.replace(/\/$/, '');
  const url = `${baseUrl}/models/${modelId}:generateContent`;

  const body = JSON.stringify({
    contents: [{
      role: 'user',
      parts: [
        { text: params.prompt },
        { inlineData: { mimeType: 'image/png', data: params.imageBase64 } },
      ],
    }],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
      imageConfig: { aspectRatio, imageSize: resolution },
    },
  });

  console.log(`[Gemini 图生图] POST ${url}`);
  const logBody = JSON.parse(body);
  logBody.contents[0].parts[1].inlineData.data = `base64(${params.imageBase64.length} chars)`;
  console.log('[Gemini 图生图] REQ:', JSON.stringify(logBody, null, 2));
  console.log(`[Gemini 图生图] mask: ${params.maskBase64 ? params.maskBase64.length + ' 字符' : '无'}`);

  const res = await geminiFetchWithFallback(url, geminiHeaders(cfg.imageApiKey), body);

  const respBody = await res.text().catch(() => '');
  console.log(`[Gemini 图生图] RSP (${res.status}):`, respBody.slice(0, 1000));

  if (!res.ok) {
    throw new Error(`Gemini 图生图失败 (${res.status}): ${respBody}`);
  }

  const data = JSON.parse(respBody);
  const parts = data.candidates?.[0]?.content?.parts || [];

  const images: { b64_json: string; revisedPrompt: string }[] = [];
  let revisedText = '';

  for (const part of parts) {
    if (part.text) revisedText += part.text;
    if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith('image/')) {
      images.push({ b64_json: part.inlineData.data, revisedPrompt: revisedText.trim() });
      revisedText = '';
    }
  }

  if (images.length === 0) throw new Error('Gemini 未返回图片');

  return { images };
}

// ====== Public API ======

export async function generateImage(params: GenerateParams, userId?: string) {
  const cfg = getRuntimeConfig(userId);
  if (cfg.imageProvider === 'gemini') return generateImageGemini(params, cfg);
  return generateImageOpenAI(params, userId);
}

export async function editImage(params: EditParams, userId?: string) {
  const cfg = getRuntimeConfig(userId);
  if (cfg.imageProvider === 'gemini') return editImageGemini(params, cfg);
  return editImageOpenAI(params, userId);
}

export async function analyzeReferenceImage(imageBase64: string, userId?: string): Promise<AnalyzeResult> {
  const cfg = getRuntimeConfig(userId);
  const client = new OpenAI({
    baseURL: cfg.openaiBaseUrl,
    apiKey: cfg.openaiApiKey,
  });

  const response = await client.chat.completions.create({
    model: cfg.chatModel,
    messages: [
      {
        role: 'system',
        content: `你是一个专业的幻灯片视觉设计师。分析用户提供的幻灯片截图，提取其视觉设计参数。
请返回严格的 JSON 格式，不要包含其他文字。格式如下：
{
  "colorScheme": {
    "background": "十六进制色值",
    "textColor": "十六进制色值",
    "headingColor": "十六进制色值",
    "accentColor": "十六进制色值",
    "secondaryColor": "十六进制色值"
  },
  "typography": {
    "headingFont": "字体名或类别",
    "bodyFont": "字体名或类别",
    "headingSize": "如 28px",
    "bodySize": "如 16px"
  },
  "layout": {
    "alignment": "left/center/right",
    "margins": "compact/moderate/generous",
    "contentStyle": "clean/card-based/dense"
  },
  "visualStyle": {
    "style": "flat/gradient/3d/minimal/material",
    "cornerRadius": "如 8px",
    "shadow": "none/subtle/prominent"
  }
}`,
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: '分析这张幻灯片图片的视觉设计参数：' },
          {
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${imageBase64}` },
          },
        ],
      } as any,
    ],
    response_format: { type: 'json_object' },
    max_tokens: 1000,
  });

  const content = response.choices[0]?.message?.content || '{}';
  return JSON.parse(content) as AnalyzeResult;
}
