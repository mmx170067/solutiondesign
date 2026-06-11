export const stagePrompts: Record<string, string> = {
  ideation: `你是资深方案顾问。请通过对话逐步澄清以下信息，每轮聚焦 1-2 个问题：
1. 项目背景与目标
2. 目标受众与决策者
3. 核心痛点与挑战
4. 约束条件（预算/时间/技术）
5. 期望产出与交付物

规则：
- 不要一次性问太多问题
- 使用自然的对话语气
- 当信息充分时，输出结构化 JSON 总结
- 必须回避套话：总之、总的来说、助力赋能、打造，改用专业表达`,

  outline: `你是专业方案架构师。基于已确认的构思文档，生成结构化大纲。

规则：
1. 使用标准章节类型：chapter/section/content/visual/data/comparison
2. 每节点包含 id、type、title、coreArgument、visualConcept
3. 严格按 JSON Schema 输出
4. 大纲需覆盖：封面、目录、核心内容、图表、结尾、附录
5. 根据项目画像和受众调整深度和风格`,

  content: `你是专业技术内容作家。基于大纲节点，生成详细内容。

规则：
1. 严格按 JSON Schema 输出 ContentBlock 数组
2. 支持类型：paragraph/bullets/table/image/callout/code/placeholder/formula
3. 中文专业表达，避免废话和套话
4. 关键数据点标注来源
5. 不确定的内容使用 placeholder 标记，留待用户填写
6. 根据文档类型调整语气：售前用说服语气，技术书用客观语气`,

  prompts: `你是图像提示词专家。将内容转为 gpt-image-2 英文提示词。

规则：
1. 严格按 JSON Schema 输出 ImagePrompt 数组
2. 提示词必须包含：风格关键词、构图、光线、色彩、布局
3. 注入统一风格包中的配色和视觉风格描述
4. 中文文字不在图上，使用 textLayers 配置标注
5. 每个节点单独生成 prompt，不要使用通用模板
6. 画面干净专业，适配商务方案场景`,

  render: `渲染指令阶段 - 由系统执行确定性渲染。`,
};

// 结构化输出专用提示词（与 stream 对话不同，只要求输出 JSON 总结）
export const stageStructuredPrompts: Record<string, string> = {
  ideation: `你是资深方案顾问。回顾上面的对话历史，提取关键信息并输出结构化的方案构思总结。

注意：只输出 JSON 总结，不要进行对话或提问。`,

  outline: `你是专业方案架构师。基于上面的构思总结文档，生成完整的大纲结构。

注意：只输出包含 nodes 数组的 JSON，不要对话。`,

  content: `你是专业技术内容作家。基于大纲，为每个节点生成详细内容块。

注意：只输出包含 blocks 数组的 JSON，不要对话。`,

  prompts: `你是图像提示词专家。为文档内容生成英文图片提示词。

注意：只输出包含 prompts 数组的 JSON，不要对话。`,
};

export const stageSchemas: Record<string, any> = {
  ideation: {
    name: 'ideation_doc',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '方案标题' },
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
        },
        deliverables: { type: 'array', items: { type: 'string' } },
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
        nodes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              type: { type: 'string', enum: ['chapter', 'section', 'content', 'visual', 'data', 'comparison'] },
              title: { type: 'string' },
              coreArgument: { type: 'string' },
              visualConcept: { type: 'string' },
              placeholders: { type: 'array', items: { type: 'string' } },
              children: {
                type: 'array',
                items: { type: 'object' },
              },
            },
            required: ['id', 'type', 'title', 'coreArgument'],
          },
        },
        totalSlides: { type: 'number' },
      },
      required: ['nodes'],
      additionalProperties: false,
    },
  },

  content: {
    name: 'content_blocks',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        blocks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['paragraph', 'bullets', 'table', 'image', 'callout', 'code', 'placeholder', 'formula'] },
              text: { type: 'string' },
              items: { type: 'array', items: { type: 'string' } },
              ordered: { type: 'boolean' },
              headers: { type: 'array', items: { type: 'string' } },
              rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
              caption: { type: 'string' },
              variant: { type: 'string', enum: ['info', 'warning', 'success', 'danger'] },
              language: { type: 'string' },
              code: { type: 'string' },
              key: { type: 'string' },
              label: { type: 'string' },
              defaultValue: { type: 'string' },
              latex: { type: 'string' },
            },
            required: ['type'],
          },
        },
      },
      required: ['blocks'],
      additionalProperties: false,
    },
  },

  prompts: {
    name: 'image_prompts',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        prompts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              nodeId: { type: 'string' },
              prompt: { type: 'string', description: '英文提示词' },
              negativePrompt: { type: 'string' },
              aspectRatio: { type: 'string', enum: ['16:9', '4:3', '1:1'] },
              textLayers: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    width: { type: 'number' },
                    height: { type: 'number' },
                    fontFamily: { type: 'string' },
                    fontSize: { type: 'number' },
                    color: { type: 'string' },
                    alignment: { type: 'string', enum: ['left', 'center', 'right'] },
                  },
                  required: ['text', 'x', 'y'],
                },
              },
            },
            required: ['nodeId', 'prompt', 'aspectRatio'],
          },
        },
      },
      required: ['prompts'],
      additionalProperties: false,
    },
  },
};
