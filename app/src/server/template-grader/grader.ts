import type { TemplateGrading, ParsedTemplate } from '@solutiondesign/shared';

export function gradeTemplate(parsed: ParsedTemplate): TemplateGrading {
  const has = {
    layouts: (parsed.layouts?.length || 0) > 0,
    placeholders: (parsed.placeholders?.length || 0) > 0,
    themeColors: parsed.theme?.colors && Object.keys(parsed.theme.colors).length >= 2,
    fonts: parsed.fonts && (parsed.fonts.heading || parsed.fonts.body),
  };

  if (has.layouts && has.placeholders && has.themeColors && has.fonts) {
    return { level: 'perfect', coverage: 95, message: '完美贴合：完全套用母版布局、占位符、主题色、字体', warnings: [], degradations: [] };
  }
  if (has.layouts && has.themeColors && has.fonts) {
    return { level: 'good', coverage: 85, message: '良好贴合：套用母版布局、主题色、字体（占位符使用默认）', warnings: ['部分占位符使用默认位置'], degradations: ['placeholder_fallback'] };
  }
  if (has.themeColors && has.fonts) {
    return { level: 'fair', coverage: 65, message: '一般贴合：仅套用主题色和字体，布局使用默认', warnings: ['布局未识别', '将使用默认布局'], degradations: ['layout_default', 'placeholder_fallback'] };
  }
  if (has.themeColors) {
    return { level: 'fair', coverage: 50, message: '一般贴合：仅套用主题色，字体和布局使用默认', warnings: ['字体未识别', '布局使用默认'], degradations: ['font_default', 'layout_default'] };
  }
  return { level: 'basic', coverage: 35, message: '基础贴合：仅使用默认模板，模板仅供参考', warnings: ['模板解析受限', '建议上传标准 PPTX 模板'], degradations: ['all_default'] };
}
