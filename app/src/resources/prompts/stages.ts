import { getExpertConfig, renderStagePrompt, buildSchema } from '../experts/index.js';

// Few-shot examples
const IDEATION_EXAMPLE = `\n\n输出示例：
{
  "title": "某省政务云平台建设项目",
  "objectives": ["完成省级政务云平台一期建设", "通过等保2.0三级测评"],
  "audience": "省大数据局领导及技术团队",
  "painPoints": ["现有系统分散、无法统一管理", "安全合规不达标"],
  "deliverables": ["需求调研报告", "技术方案", "实施计划"],
  "ready": true
}`;

const OUTLINE_EXAMPLE = `\n\n输出示例：
{
  "name": "某省政务云平台建设方案",
  "overview": "本项目旨在建设省级政务云平台，实现委办局业务的统一承载和资源集约化管理...",
  "chapters": [
    { "id": "ch1", "title": "项目背景与现状分析", "coreArgument": "当前省级政务系统分散建设，形成了多个信息孤岛" },
    { "id": "ch2", "title": "总体架构设计", "coreArgument": "采用\"一云多芯\"架构，兼顾信创适配和性能需求" }
  ]
}`;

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
        { "type": "image", "position": "bottom", "imagePrompt": "多个独立系统通过虚线连接到一个中心云平台的架构示意图", "aspectRatio": "16:9" }
      ],
      "imageGenerationPrompt": "标题：「项目背景与挑战」 / 正文：「客户面临三大核心挑战——系统分散、数据孤岛、安全合规不达标」 / 配图：多个独立系统通过虚线连接到一个中心云平台的架构示意图",
      "imageGenerationPromptClean": "配图：多个独立系统通过虚线连接到一个中心云平台的架构示意图",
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
      "imageGenerationPrompt": "标题：「系统分散现状」 / 图表数据：部门（教育局/卫健委/交通局） | 现有系统数（5/3/4） | 数据格式（SQL Server/Oracle/MySQL） / 来源：2024年IT系统普查",
      "imageGenerationPromptClean": "图表：柱状图显示各部门系统数量分布 / 数据点位置示意 / 底部来源标注位置",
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
      "imageGenerationPrompt": "标题：安全合规差距分析 / 对比左：当前——等保1.0一级 / 对比右：目标——三级安全管理制度、数据加密存储与传输、日志审计与追溯",
      "imageGenerationPromptClean": "对比左：当前状态区域 / 对比右：目标状态区域 / 左右对比布局框架",
      "speakerNotes": "安全合规是硬性要求，不达标将面临处罚"
    }
  ]
}`;

// ======== JSON Schema ========
export const SCHEMAS: Record<string, any> = {
  ideation: {
    name: 'ideation_doc',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '方案/文档标题' },
        objectives: { type: 'array', items: { type: 'string' }, description: '核心目标' },
        audience: { type: 'string', description: '目标受众' },
        painPoints: { type: 'array', items: { type: 'string' }, description: '核心痛点' },
        constraints: {
          type: 'object',
          properties: {
            budget: { type: 'string' },
            timeline: { type: 'string' },
            technology: { type: 'string' },
          },
          additionalProperties: false,
        },
        deliverables: { type: 'array', items: { type: 'string' } },
        keyIssues: { type: 'array', items: { type: 'string' }, description: '领域关键问题' },
        stakeholders: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string' },
              concern: { type: 'string' },
            },
            additionalProperties: false,
          },
        },
        expertAdvice: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              role: { type: 'string', description: '专家角色' },
              advice: { type: 'string', description: '建议内容' },
              priority: { type: 'string', enum: ['high', 'medium', 'low'], description: '建议优先级' },
            },
            required: ['role', 'advice'],
            additionalProperties: false,
          },
          description: '多角色专家建议列表',
        },
        ready: { type: 'boolean', description: '是否已充分了解需求，可进入下一阶段' },
      },
      required: ['title', 'objectives', 'audience', 'painPoints', 'deliverables', 'ready'],
      additionalProperties: false,
    },
  },

  outline: {
    name: 'outline_doc',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '文档目录名称' },
        overview: { type: 'string', description: '文档概述/背景说明' },
        chapters: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              coreArgument: { type: 'string', description: '核心论点/章节摘要' },
            },
            required: ['id', 'title', 'coreArgument'],
            additionalProperties: false,
          },
        },
      },
      required: ['name', 'chapters'],
      additionalProperties: false,
    },
  },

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
                  description: '参数化的视觉元素列表（每个元素描述其类型、位置、样式、生图提示词）',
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
                imageGenerationPrompt: { type: 'string', description: '按布局类型忠实呈现 elements 所有内容的结构化描述（含文字），仅描述结构和内容，禁止视觉风格描述，用于 AI 生图（可选）' },
                imageGenerationPromptClean: { type: 'string', description: '同结构的无文字版本，仅保留布局框架和视觉元素，去掉所有文字内容，禁止视觉风格描述（可选）' },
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
                        fontWeight: { type: 'string' },
                      },
                      additionalProperties: false,
                    },
                  },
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
};

export const DEFAULT_TEXT_RATIO = 50;

export function getStagePrompt(docType: string, stage: string): string {
  const config = getExpertConfig(docType);
  return renderStagePrompt(config, stage);
}

export function getStageSchema(
  docType: string,
  stage: string,
  slideConfig?: { textRatio?: number; slideStyle?: string },
): { structuredPrompt: string; schema: any } {
  const config = getExpertConfig(docType);
  const basePrompt = renderStagePrompt(config, stage);

  let structuredPrompt: string;

  if (stage === 'ideation') {
    structuredPrompt = basePrompt + '\n\n基于以上所有系统信息和用户输入，提取关键信息并输出结构化的方案总结。\n注意：只输出 JSON 总结，不要进行对话或提问。' + IDEATION_EXAMPLE;
  } else if (stage === 'outline') {
    structuredPrompt = basePrompt + '\n\n注意：只输出包含 name+chapters 的 JSON，不要对话。' + OUTLINE_EXAMPLE;
  } else if (stage === 'content') {
    structuredPrompt = basePrompt;
  } else if (stage === 'prompts') {
    structuredPrompt = basePrompt + '\n\n注意：只输出包含 slides 数组的 JSON，不要对话。' + PROMPTS_EXAMPLE;
    const ratio = slideConfig?.textRatio ?? DEFAULT_TEXT_RATIO;
    const style = slideConfig?.slideStyle || '图文混排';
    const imageRatio = 100 - ratio;
    let styleRule = '';
    if (style === '文字为主') styleRule = '优先使用 title_content / two_column 布局，每张幻灯片文字元素占 70% 以上';
    else if (style === '图片为主') styleRule = '优先使用 title_content / comparison 布局，每张幻灯片至少 1 个大图元素，文字精简';
    else if (style === '数据图表') styleRule = '优先使用 data_chart 布局，每张幻灯片以图表为核心';
    else if (style === '架构图') styleRule = '优先使用 title_content 布局，每张幻灯片包含架构图/流程图';
    else styleRule = '混合使用各类布局，文字与图片均衡';
    const textRatioRules = `## 图文比例规则\n文字占比 ${ratio}%，图片占比 ${imageRatio}%。${styleRule}`;
    // 优先级：替换 {TEXT_RATIO_RULES} 占位符（旧模板），无占位符时追加到末尾（自定义 prompt）
    if (structuredPrompt.includes('{TEXT_RATIO_RULES}')) {
      structuredPrompt = structuredPrompt.replace('{TEXT_RATIO_RULES}', textRatioRules);
    } else {
      structuredPrompt += '\n\n' + textRatioRules;
    }
  } else {
    structuredPrompt = basePrompt;
  }

  let schema: any = SCHEMAS[stage] || null;

  // Merge docType-specific schema extensions for ideation stage
  if (stage === 'ideation') {
    const extSchema = buildSchema(config, stage);
    if (extSchema) {
      schema = extSchema;
    }
  }

  return { structuredPrompt, schema };
}
