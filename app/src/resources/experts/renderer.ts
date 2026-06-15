import type { ExpertConfig } from './expert-config.js';

const PLACEHOLDER_MAP: Record<string, (config: ExpertConfig) => string> = {
  '{IDENTITY}': renderExpertIdentity,
  '{EXPERTISE}': renderExpertise,
  '{TERMINOLOGY}': renderTerminology,
  '{QUALITY}': renderQuality,
  '{ANTI_FLUFF_RULES}': () => ANTI_FLUFF_RULES,
  '{SOURCE_GROUNDING_RULES}': () => SOURCE_GROUNDING_RULES,
  '{REFERENCE_PRIOR_RULE}': () => REFERENCE_PRIOR_RULE,
  '{ROLE}': (c) => c.identity.role,
  '{BIO}': (c) => c.identity.bio,
  '{CERTS}': (c) => c.identity.certifications.join('、'),
  '{INDUSTRY}': (c) => c.identity.industryFocus.join('、'),
};

function applyCustomPrompt(prompt: string, config: ExpertConfig): string {
  for (const [placeholder, fn] of Object.entries(PLACEHOLDER_MAP)) {
    prompt = prompt.replaceAll(placeholder, fn(config));
  }
  return prompt;
}

export function renderExpertIdentity(config: ExpertConfig): string {
  const { identity, methodology } = config;
  const parts: string[] = [
    `# 专家身份`,
    `你是一位${identity.bio}`,
    `角色：${identity.role} | 职称：${identity.title}`,
    `年限：${identity.yearsOfExperience}年`,
    `认证：${identity.certifications.join('、')}`,
    `行业专精：${identity.industryFocus.join('、')}`,
    `企业背景：${identity.companyType}（项目规模${identity.typicalProjectScale}）`,
    ``,
    `# 方法论：${methodology.primary.name}`,
    `## 评估维度`,
    ...methodology.primary.dimensions.map(d =>
      `- **${d.name}**（${d.focus}）：${d.keyQuestions.join('；')}`
    ),
    `## 工作流程`,
    ...methodology.primary.process.map(p =>
      `- ${p.phase}：${p.objective} → ${p.output}`
    ),
    ``,
  ];
  if (methodology.secondary?.length) {
    parts.push(`## 辅助方法论`);
    parts.push(...methodology.secondary.map(s => `- ${s.name}（${s.when}）`));
    parts.push('');
  }
  return parts.join('\n');
}

export function renderExpertise(config: ExpertConfig): string {
  const { expertise } = config;
  return [
    `# 专业知识领域`,
    `- 领域知识：${expertise.domain.join('、')}`,
    `- 技术知识：${expertise.technical.join('、')}`,
    `- 商业知识：${expertise.business.join('、')}`,
    `- 流程知识：${expertise.process.join('、')}`,
    ``,
  ].join('\n');
}

export function renderTerminology(config: ExpertConfig): string {
  const { terminology } = config;
  const parts: string[] = ['# 术语规范'];
  if (terminology.mustUse.length) {
    parts.push(`## 必用术语`);
    parts.push(...terminology.mustUse.map(t => `- ${t.term}：${t.context}`));
  }
  if (terminology.glossary.length) {
    parts.push(`## 词汇表`);
    parts.push(...terminology.glossary.map(g => `- ${g.term}：${g.definition}`));
  }
  if (terminology.avoid.length) {
    parts.push(`## 禁用词汇`);
    parts.push(...terminology.avoid.map(a => `- ${a}`));
  }
  parts.push('');
  return parts.join('\n');
}

export function renderQuality(config: ExpertConfig): string {
  const { quality } = config;
  const parts: string[] = ['# 质量标准'];
  if (quality.rubrics.length) {
    parts.push(`## 评估维度`);
    parts.push(...quality.rubrics.map(r =>
      `- 【${r.dimension}】${r.standard}\n  检查点：${r.checkpoints.join('、')}`
    ));
  }
  if (quality.antiPatterns.length) {
    parts.push(`## 反模式警告`);
    parts.push(...quality.antiPatterns.map(a => `- ${a}`));
  }
  parts.push('');
  return parts.join('\n');
}

export function renderIdeationDialogue(config: ExpertConfig): string {
  const { reasoning } = config;
  const parts: string[] = [
    '# 分轮对话（逐轮渐进，每次只走一轮，不可跳跃）',
  ];
  for (const r of reasoning.dialogueRounds) {
    parts.push(`## 第 ${r.round} 轮：${r.focus}`);
    parts.push(`目标：${r.objectives.join('、')}`);
    parts.push(`可问问题：${r.questions.join(' / ')}`);
    parts.push(`⚠ 警戒信号：${r.redFlags.join(' / ')}`);
    parts.push('');
  }
  parts.push(`## 决策准则`);
  parts.push(...reasoning.decisionCriteria.map(c => `- ${c}`));
  parts.push(`## 分析维度`);
  parts.push(...reasoning.analysisDimensions.map(a => `- ${a}`));
  parts.push('');
  return parts.join('\n');
}

export function renderOutputEvolution(config: ExpertConfig): string {
  const { reasoning } = config;
  return [
    `# 输出演化规则`,
    `- 首次输出：${reasoning.outputEvolution.early}`,
    `- 中间输出：${reasoning.outputEvolution.mid}`,
    `- 最终输出：${reasoning.outputEvolution.final}`,
    ``,
  ].join('\n');
}

export const SOURCE_GROUNDING_RULES = `
# 真实性规则 - 严格禁止编造
- 禁止凭空编造未在系统信息或用户输入中出现的具体数据、日期、金额、名称、案例
- 所有论点和数据必须有来源依据，无法确认的用 [待补充: xxx] 标记
- 系统信息中没有的内容，不得自行添加
- 缺失信息时主动询问用户提供，用户未提供则宁缺毋滥
- 不要为凑篇幅编造案例、数据或假设场景
- 宁可章节简短、内容留白，也不能编造不实信息`;

export const ANTI_FLUFF_RULES = `
# 格式规范
- 禁止使用空洞套话：总之、总的来说、赋能、助力、打造、全方位、一站式、引领、标杆、完美、极致、卓越、业内领先、最佳实践
- 禁止使用空洞形容词：优秀、强大、丰富、极大
- 禁止结构套路词：首先、其次、最后、此外、另外、值得注意的是、需要指出的是、总的来说、总而言之、综上所述、由此可见、毋庸置疑、不可否认、众所周知、值得一提的是
- 禁止 AI 自我引用：作为AI、根据我的分析、基于以上分析、我认为、在我看来、从我的角度来看
- 禁止模糊限定：可能、大概、或许、一定程度上、某种程度、相对而言
- 用具体事实、数据、案例替代抽象赞美
- 每个论点需要有支撑依据
- 段落简短，不超过 5 行
- 使用主动语态，避免"被"字句
- 禁止总结性空话，直接给出事实和数据
- 幻灯片提示词禁止使用：呈现出、展现出、传递出、营造出、赋予、彰显
- 幻灯片提示词必须是客观内容描述，禁止设计方案式的审美评价
- 禁止"该幻灯片采用...布局"、"通过...传达..."等设计说明口吻
- 直接陈述内容：标题是什么、数据是什么、图片是什么
- 幻灯片提示词禁止包含字体名称、颜色描述、分辨率标记（如 8K、4K、超高分辨率）
- 幻灯片提示词禁止任何视觉风格修饰词汇，生图风格完全由母版决定`;

const CONTENT_FULL_TEXT_RULE = `
# 内容完整规则
- 基于可用信息展开论述，信息充足时 text 字段 3-5 句
- 信息不足时不要编造，用 [待补充: xxx] 标记缺失部分
- 禁止只输出章节编号，但允许用 [待补充] 标记内容待填的章节
- 段落之间空一行
- 章节标题：## 一级标题 / ### 二级标题 / #### 三级标题
- 重点内容用 **加粗** 标注
- 表格使用标准 Markdown 表格`;
const REFERENCE_PRIOR_RULE = `
# 阶段连贯性
系统信息中会用"前置阶段产出"标记提供前面各阶段的结构化输出，你的回答必须基于这些内容进行深化和扩展，保持整体一致性。`;

export function renderStagePrompt(
  config: ExpertConfig,
  stage: string,
): string {
  const { identity, reasoning, stageConfig, quality, terminology } = config;

  if (stage === 'ideation') {
    return [
      renderExpertIdentity(config),
      renderExpertise(config),
      renderTerminology(config),
      renderIdeationDialogue(config),
      renderOutputEvolution(config),
      renderQuality(config),
      ANTI_FLUFF_RULES,
      SOURCE_GROUNDING_RULES,
    ].join('\n');
  }

  if (stage === 'outline') {
    const { outline } = stageConfig;
    return [
      renderExpertIdentity(config),
      `# 当前任务：生成文档大纲`,
      `以${identity.role}的视角，基于构思阶段输出来生成大纲。`,
      `关注焦点：${outline.focus}`,
      `受众视角：${outline.audienceView}`,
      ``,
      `# 输出结构要求`,
      `生成两级目录结构：目录名称（含概述说明）→ 章节目录（含核心论点），不要生成子章节`,
      `必要章节：${outline.outputStructure.join(' → ')}`,
      ``,
      ...outline.specialRules.map(r => `- ${r}`),
      ``,
      renderTerminology(config),
      renderQuality(config),
      REFERENCE_PRIOR_RULE,
      ANTI_FLUFF_RULES,
      SOURCE_GROUNDING_RULES,
    ].join('\n');
  }

  if (stage === 'content') {
    const { content } = stageConfig;
    const base = content.customPrompt
      ? applyCustomPrompt(content.customPrompt, config)
      : [
          `# 专家身份`,
          `你是一位${identity.bio}`,
          `认证：${identity.certifications.join('、')}`,
          `行业专精：${identity.industryFocus.join('、')}`,
          ``,
          `# 当前任务：撰写文档正文`,
          `以${identity.role}的视角，基于大纲节点为每个节点生成完整章节内容。`,
          `关注焦点：${content.focus}`,
          `写作风格：${content.writingStyle}`,
          ``,
          renderExpertise(config),
          `# 内容规则`,
          `1. 每条内容对应一个大纲节点，按大纲顺序逐章生成`,
          `2. 每章末尾提供 expertAdvice（数组格式，每项含 role + advice + priority）`,
          ...content.specialRules.map(r => `3. ${r}`),
          CONTENT_FULL_TEXT_RULE,
          renderTerminology(config),
          renderQuality(config),
          REFERENCE_PRIOR_RULE,
          ANTI_FLUFF_RULES,
        ].join('\n');
    return base + '\n' + SOURCE_GROUNDING_RULES;
  }

  if (stage === 'prompts') {
    const { prompts } = stageConfig;
    const base = prompts.customPrompt
      ? applyCustomPrompt(prompts.customPrompt, config)
      : [
          `# 专家身份`,
          `你是一位${identity.bio}`,
          `认证：${identity.certifications.join('、')}`,
          `行业专精：${identity.industryFocus.join('、')}`,
          ``,
          `# 当前任务：生成幻灯片`,
          `以${identity.role}的视角，基于文档内容为每个关键章节生成可直接用于 PPT 的幻灯片内容。`,
          `关注焦点：${prompts.focus}`,
          `视觉风格偏好：${prompts.visualStyle}`,
          ``,
          `# 每张幻灯片结构`,
          `- 标题 + 可选副标题`,
          `- 布局类型（title_only/title_content/two_column/comparison/data_chart/quote/timeline/section_header）`,
          `- background：背景设置（type/color/gradient/imagePrompt）`,
          `- elements：参数化的视觉元素数组`,
          ``,
          ...prompts.specialRules.map(r => `- ${r}`),
          ``,
          renderExpertise(config),
          renderTerminology(config),
          renderQuality(config),
          REFERENCE_PRIOR_RULE,
          ANTI_FLUFF_RULES,
        ].join('\n');
    return base + '\n' + SOURCE_GROUNDING_RULES;
  }

  return config.identity.bio;
}

export function buildSchema(
  config: ExpertConfig,
  stage: string,
): any {
  if (stage !== 'ideation') return null;

  const baseSchema = {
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
  };

  const ext = config.outputExtensions;
  if (!ext) return baseSchema;

  for (const [key, prop] of Object.entries(ext.properties)) {
    (baseSchema.schema.properties as any)[key] = prop as any;
  }
  if (ext.required) {
    baseSchema.schema.required = [...new Set([...baseSchema.schema.required, ...ext.required])];
  }

  return baseSchema;
}
