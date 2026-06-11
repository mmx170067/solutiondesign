import fs from 'fs';
import JSZip from 'jszip';
import type { ParsedTemplate } from '@solutiondesign/shared';

export async function parseTemplate(filePath: string, type: 'pptx' | 'docx' | 'xlsx'): Promise<ParsedTemplate> {
  if (type === 'pptx') return parsePptx(filePath);
  if (type === 'docx') return parseDocx(filePath);
  if (type === 'xlsx') return parseXlsx(filePath);
  throw new Error('不支持的文件类型');
}

async function parsePptx(filePath: string): Promise<ParsedTemplate> {
  const buffer = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buffer);
  const warnings: string[] = [];

  // 主题色
  const themeColors: Record<string, string> = {};
  const themeFile = zip.file('ppt/theme/theme1.xml');
  let headingFont = '';
  let bodyFont = '';
  if (themeFile) {
    const themeXml = await themeFile.async('string');
    const colorMatches = themeXml.matchAll(/<a:srgbClr val="([0-9A-Fa-f]{6})"/g);
    for (const match of colorMatches) {
      themeColors[`color${Object.keys(themeColors).length + 1}`] = `#${match[1]}`;
    }
    const majorFont = themeXml.match(/<a:majorFont>.*?typeface="([^"]+)"/s);
    const minorFont = themeXml.match(/<a:minorFont>.*?typeface="([^"]+)"/s);
    headingFont = majorFont?.[1] || '';
    bodyFont = minorFont?.[1] || '';
  }

  // 布局：从 slideLayout XML 中提取 name 和占位符
  const layoutFiles = Object.keys(zip.files)
    .filter(f => f.startsWith('ppt/slideLayouts/') && f.endsWith('.xml'));

  const layouts: { name: string; placeholders: any[] }[] = [];
  for (const lf of layoutFiles) {
    const content = await zip.files[lf].async('string');
    const nameMatch = content.match(/p:sldLayout[^>]*?name="([^"]+)"/);
    const name = nameMatch?.[1] || lf.replace('ppt/slideLayouts/', '').replace('.xml', '');

    const phs: any[] = [];
    const phMatches = content.matchAll(/<p:ph[^>]*?(?:type="([^"]+)")?[^>]*?(?:idx="(\d+)")?[^>]*\/>/gs);
    for (const ph of phMatches) {
      phs.push({ type: ph[1] || 'body', idx: parseInt(ph[2] || '0') });
    }

    layouts.push({ name, placeholders: phs });
  }

  // 占位符去重汇总
  const allPlaceholders = [...new Set(layouts.flatMap(l => l.placeholders.map(p => p.type)))];

  if (Object.keys(themeColors).length === 0) {
    warnings.push('未找到主题色定义');
  }
  if (layouts.length === 0) {
    warnings.push('未找到幻灯片布局');
  }

  return {
    type: 'pptx',
    layouts,
    placeholders: allPlaceholders.map(p => ({ type: p })),
    theme: Object.keys(themeColors).length > 0 ? { colors: themeColors } : null,
    fonts: { heading: headingFont, body: bodyFont },
    warnings,
  };
}

async function parseDocx(filePath: string): Promise<ParsedTemplate> {
  const buffer = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buffer);
  const warnings: string[] = [];

  // 提取样式
  const styles: string[] = [];
  const styleFile = zip.file('word/styles.xml');
  if (styleFile) {
    const content = await styleFile.async('string');
    const styleMatches = content.matchAll(/<w:style[^>]*w:styleId="([^"]+)"[^>]*>/g);
    for (const match of styleMatches) {
      styles.push(match[1]);
    }
  }

  // 提取主题色（通过 document.xml 中的 theme 引用）
  const themeColors: Record<string, string> = {};
  const themeFile = zip.file('word/theme/theme1.xml');
  if (themeFile) {
    const themeXml = await themeFile.async('string');
    const colorMatches = themeXml.matchAll(/<a:srgbClr val="([0-9A-Fa-f]{6})"/g);
    for (const match of colorMatches) {
      themeColors[`color${Object.keys(themeColors).length + 1}`] = `#${match[1]}`;
    }
  }

  if (styles.length === 0) {
    warnings.push('未找到样式定义');
  }

  return {
    type: 'docx',
    layouts: [],
    placeholders: [],
    theme: Object.keys(themeColors).length > 0 ? { colors: themeColors } : null,
    fonts: {},
    styles,
    warnings: styles.length === 0 ? ['简化版解析'] : warnings,
  };
}

async function parseXlsx(filePath: string): Promise<ParsedTemplate> {
  const buffer = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(buffer);
  const warnings: string[] = [];

  // 提取主题色
  const themeColors: Record<string, string> = {};
  const themeFile = zip.file('xl/theme/theme1.xml');
  if (themeFile) {
    const themeXml = await themeFile.async('string');
    const colorMatches = themeXml.matchAll(/<a:srgbClr val="([0-9A-Fa-f]{6})"/g);
    for (const match of colorMatches) {
      themeColors[`color${Object.keys(themeColors).length + 1}`] = `#${match[1]}`;
    }
  }

  // 提取 sheet 名称
  const sheets: string[] = [];
  const wbFile = zip.file('xl/workbook.xml');
  if (wbFile) {
    const content = await wbFile.async('string');
    const sheetMatches = content.matchAll(/<sheet[^>]*name="([^"]+)"/g);
    for (const match of sheetMatches) {
      sheets.push(match[1]);
    }
  }

  if (sheets.length === 0) {
    warnings.push('未找到工作表定义');
  }

  return {
    type: 'xlsx',
    layouts: [],
    placeholders: [],
    theme: Object.keys(themeColors).length > 0 ? { colors: themeColors } : null,
    fonts: {},
    warnings: sheets.length === 0 ? ['简化版解析'] : warnings,
    sheets,
  };
}
