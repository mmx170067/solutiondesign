# Slide Element Structure — Implementation Plan

## Overview

Replace abstract `sections` content blocks with parameterized visual elements (`elements`) that describe each slide component's type, position, style, and image generation prompts.

## Files to change (6 total)

### 1. `app/src/resources/prompts/stages.ts`

#### A. Replace PROMPTS_EXAMPLE (line 741)

Old:
```
const PROMPTS_EXAMPLE = `\n\n输出示例：
{
  "slides": [
    {
      "title": "项目背景与挑战",
      "layout": "title_content",
      "sections": [
        { "type": "text", "content": "客户面临三大核心挑战...", "position": "full" }
      ],
      "visualDescription": {
        "colorScheme": { "background": "深蓝色渐变 #0a1628 → #1a3a5c", "textColor": "#ffffff", "accentColor": "#ff6b35" },
        "layout": { "imagePosition": "left", "imageStyle": "圆角阴影", "textAlignment": "left", "arrangement": "左图右文，图文比约 1:1" },
        "decorElements": "底部浅色波浪线条"
      },
      "speakerNotes": "重点强调客户痛点"
    }
  ]
}`;
```

New:
```
const PROMPTS_EXAMPLE = `\n\n输出示例：
{
  "slides": [
    {
      "title": "项目背景与挑战",
      "layout": "title_content",
      "background": {
        "type": "gradient",
        "gradient": { "startColor": "#0a1628", "endColor": "#1a3a5c", "direction": "vertical" }
      },
      "elements": [
        { "type": "title", "content": "项目背景与挑战", "position": "top", "style": { "fontSize": 36, "color": "#ffffff", "fontWeight": "bold", "alignment": "center" } },
        { "type": "text", "content": "客户面临三大核心挑战：系统分散、数据孤岛、安全合规不达标", "position": "center", "style": { "fontSize": 18, "color": "#e0e0e0", "alignment": "center" } },
        { "type": "image", "position": "bottom", "imagePrompt": "多个独立系统通过虚线连接到一个中心云平台的架构示意图，蓝白配色", "aspectRatio": "16:9" }
      ],
      "imageGenerationPrompt": "深蓝色渐变背景的幻灯片，标题'项目背景与挑战'居中上方，下方是三个系统连接到中心云的架构示意图，专业商务风格",
      "speakerNotes": "重点强调客户痛点"
    },
    {
      "title": "系统分散现状",
      "layout": "data_chart",
      "background": { "type": "solid", "color": "#ffffff" },
      "elements": [
        { "type": "title", "content": "系统分散现状", "position": "top", "style": { "fontSize": 32, "color": "#333333", "fontWeight": "bold" } },
        { "type": "table", "headers": ["部门", "现有系统数", "数据格式"], "rows": [["教育局", "5", "SQL Server"], ["卫健委", "3", "Oracle"], ["交通局", "4", "MySQL"]], "position": "center", "style": { "fontSize": 14, "color": "#555555" } },
        { "type": "text", "content": "数据来源：2024年IT系统普查", "position": "bottom", "style": { "fontSize": 11, "color": "#999999", "alignment": "right" } }
      ],
      "speakerNotes": "用数据说明系统分散的严重性"
    },
    {
      "title": "安全合规差距",
      "layout": "comparison",
      "background": { "type": "gradient", "gradient": { "startColor": "#f8f9fa", "endColor": "#ffffff", "direction": "horizontal" } },
      "elements": [
        { "type": "title", "content": "安全合规差距分析", "position": "top", "style": { "fontSize": 32, "color": "#e74c3c", "fontWeight": "bold", "alignment": "center" } },
        { "type": "text", "content": "当前：等保1.0一级", "position": "left", "style": { "fontSize": 18, "color": "#e74c3c", "fontWeight": "bold" } },
        { "type": "bullet_list", "items": ["三级安全管理制度", "数据加密存储与传输", "日志审计与追溯"], "position": "right", "style": { "fontSize": 16, "color": "#333333" } }
      ],
      "speakerNotes": "安全合规是硬性要求，不达标将面临处罚"
    }
  ]
}`;
```

#### B. Update PROMPTS_PROMPTS templates (lines 643-718)

Replace the 4 prompt variants. Each needs to describe the new `elements` format.

For `general_business`:
```
你是 PPT 幻灯片设计专家。基于文档内容为每个关键章节生成可直接用于 PPT 的幻灯片内容。

每张幻灯片结构：
- 标题 + 可选副标题
- 布局类型（title_only/title_content/two_column/comparison/data_chart/quote/timeline/section_header）
- background：背景设置（type/color/gradient/imagePrompt）
- elements：参数化的视觉元素数组，每个元素包含：
  - type：元素类型（title/subtitle/text/bullet_list/table/image/chart/icon/callout/divider）
  - content：文字内容
  - items：列表项
  - headers/rows：表格数据
  - position：位置（left/center/right/top/bottom/full）
  - style：样式参数（fontSize/color/fontWeight/alignment/backgroundColor等）
  - imagePrompt：该元素的AI生图提示词（重要：图片类元素必须提供）
- imageGenerationPrompt：整张幻灯片的画面描述，用于直接AI生图（可选，建议提供）
- 讲者备注

规则：
1. 正文每个大纲章节需要生成 3-6 张幻灯片，从不同角度展开该章节内容
2. 内容必须完整、可直接用于 PPT 制作，无需编辑
3. 商务风格：简洁、专业、清晰，每页聚焦一个核心信息
4. 每个 elements 中的元素必须明确 type、position、content 或 imagePrompt
5. 图片类元素（type=image）必须提供 imagePrompt 字段描述画面内容
6. 数据用表格呈现（type=table），突出关键数字
7. 推荐提供 imageGenerationPrompt 字段，描述整页画面用于AI生图
8. 讲者备注应包含开场引导语和强调要点
9. 幻灯片数量控制在 10-30 张
${REFERENCE_PRIOR_RULE}
${COMMON_RULES}`
```

For `architecture`:
```
你是 PPT 架构设计专家。基于文档内容为技术节点生成幻灯片内容。

规则：
1. 偏重架构图/拓扑图/流程图（使用 type=image + imagePrompt 描述），每个技术节点需要生成 2-4 张幻灯片
2. 每张幻灯片使用 elements 数组描述各视觉元素：
   - type=title：标题
   - type=image：架构图（必须提供 imagePrompt）
   - type=text/bullet_list：说明文字
   - type=table：技术参数对比
3. position 指定位置（left/right/center/top/bottom/full）
4. style 指定样式参数（fontSize/color/fontWeight等）
5. 图片类必须提供 imagePrompt 字段
6. 推荐提供 imageGenerationPrompt 描述整页画面
7. 风格：科技感、蓝白配色，一页一主题
8. 数据流方向、协议、接口等关键信息必须在 imagePrompt 中明确标注
9. 讲者备注包含技术解释要点
${REFERENCE_PRIOR_RULE}
${COMMON_RULES}`
```

For `data_visual`:
```
你是 PPT 数据汇报专家。基于文档内容生成数据驱动的幻灯片内容。

规则：
1. 每张幻灯片以数据和图表为核心，选择最合适的图表类型
2. 使用 elements 数组描述各视觉元素：
   - type=title：标题
   - type=chart：图表（chartType: bar/line/pie/area）
   - type=table：数据表格
   - type=text：关键发现
3. 每个元素指定 position、style 参数
4. 图片元素（type=image）提供 imagePrompt 描述图表画面
5. 推荐提供 imageGenerationPrompt 描述整页画面
6. 突出趋势、对比和异常值，每页不超过 3 个重点数据
7. 数据来源和时间范围必须标注
8. 讲者备注包含数据解读要点
${REFERENCE_PRIOR_RULE}
${COMMON_RULES}`
```

For `screenshot`:
```
你是 PPT 操作指南专家。基于文档内容生成操作步骤类幻灯片内容。

规则：
1. 步骤清晰，每页聚焦一个操作步骤
2. 使用 elements 数组描述各视觉元素：
   - type=title：步骤标题
   - type=image：界面示意图（必须提供 imagePrompt 描述界面布局和关键控件位置）
   - type=text：操作说明
3. 每个元素指定 position、style 参数
4. 图片元素必须提供 imagePrompt
5. 推荐提供 imageGenerationPrompt 描述整页画面
6. 操作说明使用祈使句，动词起始
7. 讲者备注包含常见问题和注意事项
${REFERENCE_PRIOR_RULE}
${COMMON_RULES}`
```

#### C. Replace SCHEMAS.prompts (lines 868-954)

Replace the entire `prompts:` block with:

```typescript
  prompts: {
    name: 'slide_deck',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        slides: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: '幻灯片标题' },
              subtitle: { type: 'string', description: '副标题（可选）' },
              layout: {
                type: 'string',
                enum: ['title_only', 'title_content', 'two_column', 'comparison', 'data_chart', 'quote', 'timeline', 'section_header'],
                description: '幻灯片布局类型',
              },
              background: {
                type: 'object',
                description: '幻灯片背景',
                properties: {
                  type: { type: 'string', enum: ['solid', 'gradient', 'image'], description: '背景类型' },
                  color: { type: 'string', description: '纯色背景色值，如 #0a1628' },
                  gradient: {
                    type: 'object',
                    properties: {
                      startColor: { type: 'string' },
                      endColor: { type: 'string' },
                      direction: { type: 'string', enum: ['horizontal', 'vertical', 'diagonal'] },
                    },
                    additionalProperties: false,
                  },
                  imagePrompt: { type: 'string', description: '背景图生成提示词' },
                  opacity: { type: 'number', description: '不透明度 0-1' },
                },
                additionalProperties: false,
              },
              elements: {
                type: 'array',
                description: '参数化的视觉元素列表',
                items: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: ['title', 'subtitle', 'text', 'bullet_list', 'table', 'image', 'chart', 'icon', 'callout', 'divider'],
                      description: '元素类型',
                    },
                    content: { type: 'string', description: '文字内容' },
                    items: { type: 'array', items: { type: 'string' }, description: '列表项' },
                    headers: { type: 'array', items: { type: 'string' }, description: '表格列头' },
                    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: '表格数据行' },
                    position: {
                      type: 'string',
                      enum: ['left', 'center', 'right', 'top', 'bottom', 'full'],
                      description: '元素在幻灯片中的位置',
                    },
                    style: {
                      type: 'object',
                      description: '样式参数',
                      properties: {
                        fontSize: { type: 'number', description: '字号' },
                        fontWeight: { type: 'string', enum: ['bold', 'normal'], description: '字重' },
                        color: { type: 'string', description: '文字颜色' },
                        alignment: { type: 'string', enum: ['left', 'center', 'right'], description: '对齐方式' },
                        fontFamily: { type: 'string', description: '字体' },
                        lineHeight: { type: 'number', description: '行高' },
                        backgroundColor: { type: 'string', description: '背景色' },
                        padding: { type: 'string', description: '内边距' },
                        borderRadius: { type: 'number', description: '圆角' },
                        shadow: { type: 'string', description: '阴影' },
                      },
                      additionalProperties: false,
                    },
                    imagePrompt: { type: 'string', description: '该元素的 AI 生图提示词' },
                    aspectRatio: { type: 'string', description: '宽高比 16:9 / 4:3 / 1:1' },
                    chartType: { type: 'string', enum: ['bar', 'line', 'pie', 'area'], description: '图表类型' },
                    chartData: { type: 'object', description: '图表数据（可选）' },
                  },
                  required: ['type'],
                  additionalProperties: false,
                },
              },
              imageGenerationPrompt: { type: 'string', description: '整张幻灯片的画面描述，用于直接 AI 生图（可选）' },
              speakerNotes: { type: 'string', description: '讲者备注（可选）' },
              sections: {
                type: 'array',
                description: '（旧格式，仅用于向后兼容）',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string', enum: ['text', 'visual', 'data', 'quote', 'bullet_list'] },
                    content: { type: 'string' },
                    description: { type: 'string' },
                    headers: { type: 'array', items: { type: 'string' } },
                    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
                    items: { type: 'array', items: { type: 'string' } },
                    source: { type: 'string' },
                    position: { type: 'string', enum: ['left', 'right', 'full'] },
                  },
                  required: ['type'],
                  additionalProperties: false,
                },
              },
              visualDescription: {
                type: 'object',
                description: '（旧格式，仅用于向后兼容）',
                properties: {
                  colorScheme: {
                    type: 'object',
                    properties: {
                      background: { type: 'string' },
                      textColor: { type: 'string' },
                      accentColor: { type: 'string' },
                      headingColor: { type: 'string' },
                    },
                    required: ['background', 'textColor', 'accentColor'],
                    additionalProperties: false,
                  },
                  layout: {
                    type: 'object',
                    properties: {
                      imagePosition: { type: 'string', enum: ['left', 'right', 'top', 'bottom', 'background', 'full'] },
                      imageStyle: { type: 'string' },
                      textAlignment: { type: 'string', enum: ['left', 'center', 'right'] },
                      arrangement: { type: 'string' },
                    },
                    required: ['imagePosition', 'arrangement'],
                    additionalProperties: false,
                  },
                  typography: {
                    type: 'object',
                    properties: {
                      fontFamily: { type: 'string' },
                      headingSize: { type: 'string' },
                      bodySize: { type: 'string' },
                    },
                    additionalProperties: false,
                  },
                  decorElements: { type: 'string' },
                },
                required: ['colorScheme', 'layout'],
                additionalProperties: false,
              },
            },
            required: ['title', 'layout'],
            additionalProperties: false,
          },
        },
      },
      required: ['slides'],
      additionalProperties: false,
    },
  },
```

---

### 2. `app/src/client/components/StageReview.tsx`

In `OutputView` for `stage === 'prompts'` (lines 236-364), replace the sections-pased rendering with elements-based rendering, with fallback to sections.

Key changes:
- Line 237: `const slides = output.slides || [];` — unchanged
- Replace the `renderSec` function (lines 243-276) with a new `renderElement` function
- Update `renderSlide` (lines 278-362) to iterate `elements` instead of `sections`

New `renderElement` function:
```tsx
const renderElement = (el: any, j: number) => (
  <div key={j} className="text-sm mb-1.5">
    {(el.type === 'title' || el.type === 'subtitle') && (
      <p className={el.type === 'title' ? 'font-semibold' : ''} style={el.style ? { fontSize: el.style.fontSize, color: el.style.color, fontWeight: el.style.fontWeight, textAlign: el.style.alignment } : {}}>
        {el.content}
      </p>
    )}
    {el.type === 'text' && (
      <p className="text-gray-700 leading-relaxed" style={el.style ? { fontSize: el.style.fontSize, color: el.style.color, textAlign: el.style.alignment } : {}}>
        {el.content}
      </p>
    )}
    {el.type === 'bullet_list' && (
      <ul className="list-disc ml-5 space-y-1 text-gray-700">
        {(el.items || []).map((item: string, k: number) => <li key={k}>{item}</li>)}
      </ul>
    )}
    {el.type === 'table' && (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {el.headers && (
          <div className="flex bg-gray-50 border-b border-gray-200">
            {el.headers.map((h: string, k: number) => (
              <span key={k} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-600">{h}</span>
            ))}
          </div>
        )}
        {(el.rows || []).map((row: string[], k: number) => (
          <div key={k} className={`flex ${k % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
            {row.map((c: string, l: number) => (
              <span key={l} className="flex-1 px-3 py-1.5 text-xs text-gray-700">{c}</span>
            ))}
          </div>
        ))}
      </div>
    )}
    {el.type === 'image' && (
      <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg border border-dashed border-gray-300 text-gray-400">
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <span className="italic text-sm">{el.imagePrompt || '图片占位'}</span>
        {el.aspectRatio && <span className="text-2xs text-gray-300 ml-auto">({el.aspectRatio})</span>}
      </div>
    )}
    {el.type === 'chart' && (
      <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 rounded-lg border border-dashed border-blue-200 text-blue-600">
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <span className="text-sm">{el.chartType?.toUpperCase() || '图表'}</span>
        <span className="text-xs text-blue-400 ml-1">图表数据</span>
      </div>
    )}
    {el.imagePrompt && el.type !== 'image' && (
      <span className="text-2xs text-gray-400 italic ml-1">生图: {el.imagePrompt.substring(0, 40)}...</span>
    )}
    {el.position && (
      <span className="text-2xs text-gray-300 ml-1">[{el.position}]</span>
    )}
  </div>
);
```

In `renderSlide`:
- Keep the `header`, `notes`, `vdBar` as-is
- Replace section-based layout rendering with elements-based
- Group elements by position:
```tsx
const elements = slide.elements || [];
// For backward compat: fallback to sections
const legacySections = !elements.length ? (slide.sections || []) : [];
const leftEls = elements.filter((e: any) => e.position === 'left');
const rightEls = elements.filter((e: any) => e.position === 'right');
const centerEls = elements.filter((e: any) => e.position === 'center' || e.position === 'full' || !e.position);
const topEls = elements.filter((e: any) => e.position === 'top');
const bottomEls = elements.filter((e: any) => e.position === 'bottom');
```

Then in each layout branch, render elements in order: top → center → left/right → bottom.

For backward compat with `legacySections`, keep the old logic as a fallback (only used when `elements` is empty).

---

### 3. `app/src/client/components/PreviewPanel.tsx`

Similar changes to `SlideCard` (lines 192-274):

- Add a helper to render an element (similar to `renderElement` in StageReview)
- Update the `SlideCard` to iterate `slide.elements` when available, fallback to `slide.sections`
- Update group-by-position logic for the new element types

---

### 4. `app/src/client/components/ExportPanel.tsx`

In the prompt tab (lines 165-209), update the slide card rendering:

```tsx
{filteredSlides.map((slide, i) => (
  <div key={i} className="bg-white rounded-lg border border-gray-200 p-3">
    <div className="flex items-center justify-between mb-2">
      <span className="text-xs font-semibold text-blue-600">Slide {i + 1}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">{slide.layout}</span>
        <button onClick={() => { ... }} className="...">{copiedSlideIdx === i ? '✓' : '📋 复制'}</button>
      </div>
    </div>
    <h4 className="text-sm font-semibold text-gray-800 mb-0.5">{slide.title}</h4>
    {slide.subtitle && <p className="text-xs text-gray-500 mb-2">{slide.subtitle}</p>}
    
    {/* Background info */}
    {slide.background && (
      <div className="mb-2 text-2xs text-gray-400">
        <span>背景: {slide.background.type} {slide.background.color || ''}</span>
        {slide.background.imagePrompt && <span> · 背景图: {slide.background.imagePrompt.substring(0, 30)}...</span>}
      </div>
    )}
    
    {/* Elements */}
    {(slide.elements || []).map((el: any, j: number) => (
      <div key={j} className="mb-1.5 last:mb-0 border-l-2 border-gray-100 pl-2">
        <div className="flex items-center gap-1">
          <span className="text-2xs px-1 py-0.5 bg-gray-100 rounded font-mono">{el.type}</span>
          {el.position && <span className="text-2xs text-gray-400">[{el.position}]</span>}
        </div>
        {el.content && <p className="text-xs text-gray-600 mt-0.5">{el.content}</p>}
        {el.imagePrompt && <p className="text-2xs text-indigo-500 mt-0.5">🖼 {el.imagePrompt}</p>}
        {el.style && (
          <div className="flex flex-wrap gap-1 mt-0.5">
            {el.style.fontSize && <span className="text-2xs text-gray-400">{el.style.fontSize}px</span>}
            {el.style.color && <span className="text-2xs text-gray-400" style={{ color: el.style.color }}>● {el.style.color}</span>}
            {el.style.fontWeight && <span className="text-2xs text-gray-400">{el.style.fontWeight}</span>}
          </div>
        )}
      </div>
    ))}
    
    {/* Fallback to legacy sections */}
    {!slide.elements?.length && (slide.sections || []).map(...)}
    
    {/* imageGenerationPrompt */}
    {slide.imageGenerationPrompt && (
      <div className="mt-2 pt-2 border-t border-dashed border-gray-200">
        <span className="text-2xs text-indigo-400">整页生图: {slide.imageGenerationPrompt}</span>
      </div>
    )}
    
    {slide.speakerNotes && (...)}
    {slide.visualDescription && (...)}
  </div>
))}
```

---

### 5. `app/src/client/components/ChatPanel.tsx`

Update `renderOutputToMd` for prompts (lines 425-447):

Replace the sections-based rendering with elements-based:
```typescript
case 'prompts': {
  if (!data.slides?.length) return '';
  return data.slides.map((s: any, i: number) => {
    const elements = s.elements || [];
    const elementLines = elements.map((el: any) => {
      switch (el.type) {
        case 'title':
        case 'subtitle':
        case 'text':
          return `[${el.type}] ${el.content || ''}`;
        case 'bullet_list':
          return (el.items || []).map((item: string) => `- ${item}`).join('\n');
        case 'table':
          const header = el.headers?.length ? `| ${el.headers.join(' | ')} |` : '';
          const rows = (el.rows || []).map((r: string[]) => `| ${r.join(' | ')} |`).join('\n');
          return `${header}\n${rows}`;
        case 'image':
          return `[图片] ${el.imagePrompt || ''}`;
        case 'chart':
          return `[${el.chartType?.toUpperCase() || '图表'}图]`;
        default:
          return el.content || '';
      }
    }).filter(Boolean).join('\n\n');
    
    // Fallback to legacy sections
    const legacyMd = (!elements.length && s.sections) ? s.sections.map(...old logic...) : '';
    
    const bgInfo = s.background ? `\n背景: ${s.background.type} ${s.background.color || ''}${s.background.imagePrompt ? ' (' + s.background.imagePrompt + ')' : ''}` : '';
    const genPrompt = s.imageGenerationPrompt ? `\n整页生图: ${s.imageGenerationPrompt}` : '';
    
    return `### 幻灯片 ${i + 1}：${s.title}\n\n${s.subtitle ? `*${s.subtitle}*\n\n` : ''}${elementLines || legacyMd}${bgInfo}${genPrompt}${s.speakerNotes ? `\n\n讲者备注: ${s.speakerNotes}` : ''}`;
  }).join('\n\n---\n\n');
}
```

---

### 6. `app/src/server/renderers/md-renderer.ts`

Update the `renderMd` function's prompts section (lines 41-82):

```typescript
if (outputs.prompts?.slides) {
  const slides = outputs.prompts.slides as any[];
  if (slides.length > 0) {
    parts.push(`## PPT 幻灯片内容\n`);
    for (const slide of slides) {
      parts.push(`### 幻灯片 ${slide.title}\n`);
      if (slide.subtitle) parts.push(`*${slide.subtitle}*\n\n`);
      parts.push(`布局: ${slide.layout}\n\n`);
      
      // Background
      if (slide.background) {
        parts.push(`背景: ${slide.background.type}`);
        if (slide.background.color) parts.push(` ${slide.background.color}`);
        if (slide.background.gradient) parts.push(` (${slide.background.gradient.startColor} → ${slide.background.gradient.endColor})`);
        if (slide.background.imagePrompt) parts.push(` - 背景图: ${slide.background.imagePrompt}`);
        parts.push('\n\n');
      }
      
      // Elements (new format)
      if (slide.elements?.length) {
        for (const el of slide.elements) {
          parts.push(`[${el.type}]${el.position ? ` (${el.position})` : ''} `);
          if (el.content) parts.push(`${el.content}\n`);
          if (el.items) (el.items as string[]).forEach((item: string) => parts.push(`  - ${item}\n`));
          if (el.headers) {
            parts.push(`  | ${el.headers.join(' | ')} |\n`);
            (el.rows || []).forEach((row: string[]) => parts.push(`  | ${row.join(' | ')} |\n`));
          }
          if (el.imagePrompt) parts.push(`  🖼 生图: ${el.imagePrompt}\n`);
          if (el.style) {
            const styleParts: string[] = [];
            if (el.style.fontSize) styleParts.push(`${el.style.fontSize}px`);
            if (el.style.color) styleParts.push(el.style.color);
            if (el.style.fontWeight) styleParts.push(el.style.fontWeight);
            if (styleParts.length) parts.push(`  [${styleParts.join(', ')}]\n`);
          }
          parts.push('\n');
        }
      }
      
      // imageGenerationPrompt
      if (slide.imageGenerationPrompt) {
        parts.push(`🎨 整页生图: ${slide.imageGenerationPrompt}\n\n`);
      }
      
      // Legacy sections
      if (!slide.elements?.length && slide.sections?.length) {
        for (const sec of slide.sections || []) {
          // ... existing section rendering logic ...
        }
      }
      
      if (slide.speakerNotes) parts.push(`讲者备注: ${slide.speakerNotes}\n\n`);
      if (slide.visualDescription) {
        // ... existing visualDescription rendering ...
      }
    }
  }
}
```

---

## Summary

| File | Change |
|---|---|
| `stages.ts` | Replace schema + prompt templates + example |
| `StageReview.tsx` | Render `elements` with fallback to `sections` |
| `PreviewPanel.tsx` | Render `elements` with fallback to `sections` |
| `ExportPanel.tsx` | Render `elements` with style params visible |
| `ChatPanel.tsx` | Update `renderOutputToMd` for prompts |
| `md-renderer.ts` | Render `elements` with fallback to `sections` |
