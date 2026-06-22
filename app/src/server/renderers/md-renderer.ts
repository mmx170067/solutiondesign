export function renderMd(outputs: Record<string, any>, docTitle: string, nodeIds?: string[]): string {
  const parts: string[] = [];
  const targetSet = nodeIds?.length ? new Set(nodeIds) : null;

  parts.push(`# ${docTitle}\n`);

  if (outputs.ideation) {
    const o = outputs.ideation;
    parts.push(`## 项目概述\n`);
    if (o.objectives) parts.push(`**核心目标**: ${o.objectives.join('、')}\n`);
    if (o.audience) parts.push(`**目标受众**: ${o.audience}\n`);
    if (o.painPoints) parts.push(`**核心痛点**: ${o.painPoints.join('; ')}\n`);
    if (o.constraints) {
      parts.push(`**约束条件**:\n`);
      if (o.constraints.budget) parts.push(`- 预算: ${o.constraints.budget}\n`);
      if (o.constraints.timeline) parts.push(`- 时间线: ${o.constraints.timeline}\n`);
      if (o.constraints.technology) parts.push(`- 技术: ${o.constraints.technology}\n`);
    }
    if (o.deliverables) parts.push(`**交付物**: ${o.deliverables.join('; ')}\n`);
    if (o.expertAdvice) {
      if (typeof o.expertAdvice === 'string') {
        parts.push(`\n> **专家建议**: ${o.expertAdvice}\n`);
      } else if (Array.isArray(o.expertAdvice)) {
        for (const a of o.expertAdvice) {
          parts.push(`> **[${a.role || '专家'}]** ${a.advice}${a.priority ? `（${a.priority === 'high' ? '高优先级' : a.priority === 'medium' ? '中优先级' : '低优先级'}）` : ''}\n`);
        }
        parts.push('\n');
      }
    }
    parts.push('\n');
  }

  if (outputs.outline?.chapters) {
    let chapters = outputs.outline.chapters;
    if (targetSet) {
      chapters = chapters.filter((ch: any) => targetSet.has(ch.id));
    }
    if (outputs.outline.name) parts.push(`## ${outputs.outline.name}\n`);
    if (outputs.outline.overview) parts.push(`${outputs.outline.overview}\n\n`);
    for (const ch of chapters) {
      parts.push(`## ${ch.title}\n`);
      if (ch.coreArgument) parts.push(`> ${ch.coreArgument}\n\n`);
    }
  }

  if (outputs.content) {
    parts.push(`\n${outputs.content}\n`);
  }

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
          const bg = slide.background;
          parts.push(`背景: ${bg.type}`);
          if (bg.color) parts.push(` ${bg.color}`);
          if (bg.gradient) parts.push(` (${bg.gradient.startColor} → ${bg.gradient.endColor})`);
          if (bg.imagePrompt) parts.push(` - 背景图: ${bg.imagePrompt}`);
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
              parts.push(`  | ${el.headers.map(() => '---').join(' | ')} |\n`);
              (el.rows || []).forEach((row: string[]) => parts.push(`  | ${row.join(' | ')} |\n`));
            }
            if (el.imagePrompt) parts.push(`  🖼 生图: ${el.imagePrompt}${el.aspectRatio ? ` (${el.aspectRatio})` : ''}\n`);
            if (el.style) {
              const sp: string[] = [];
              if (el.style.fontSize) sp.push(`${el.style.fontSize}px`);
              if (el.style.color) sp.push(el.style.color);
              if (el.style.fontWeight) sp.push(el.style.fontWeight);
              if (sp.length) parts.push(`  [${sp.join(', ')}]\n`);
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
            switch (sec.type) {
              case 'text':
                parts.push(`${sec.content}\n\n`);
                break;
              case 'bullet_list':
                (sec.items || []).forEach((item: string) => parts.push(`- ${item}\n`));
                parts.push('\n');
                break;
              case 'data':
                if (sec.headers) parts.push(`| ${sec.headers.join(' | ')} |\n| ${sec.headers.map(() => '---').join(' | ')} |\n`);
                (sec.rows || []).forEach((row: string[]) => parts.push(`| ${row.join(' | ')} |\n`));
                parts.push('\n');
                break;
              case 'visual':
                parts.push(`[视觉元素] ${sec.description || ''}\n\n`);
                break;
              case 'quote':
                parts.push(`> ${sec.content}\n`);
                if (sec.source) parts.push(`> — ${sec.source}\n`);
                parts.push('\n');
                break;
            }
          }
        }
        if (slide.speakerNotes) parts.push(`讲者备注: ${slide.speakerNotes}\n\n`);
        if (slide.visualDescription) {
          const vd = slide.visualDescription;
          parts.push(`🎨 [${vd.layout?.imagePosition || ''} ${vd.layout?.arrangement || ''}] `);
          if (vd.colorScheme) parts.push(`背景:${vd.colorScheme.background} 文字:${vd.colorScheme.textColor} 强调:${vd.colorScheme.accentColor}`);
          parts.push(`\n\n`);
        }
      }
    }
  }

  return parts.join('');
}

export function renderMdMultiDocument(documents: { id: string; title: string; outputs: Record<string, any> }[]): string {
  const parts: string[] = [];
  for (const doc of documents) {
    if (parts.length > 0) parts.push('\n---\n');
    parts.push(renderMd(doc.outputs, doc.title));
  }
  return parts.join('\n');
}
