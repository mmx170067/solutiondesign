import pptxgen from 'pptxgenjs';
import type { UnifiedDocument, UnifiedStylePack } from '@solutiondesign/shared';

function hex(c: string | undefined): string {
  return (c || '000000').replace('#', '');
}

export async function renderPpt(
  document: UnifiedDocument,
  stylePack: UnifiedStylePack | null,
  _template: any,
  outputPath: string,
  language: string = 'zh'
): Promise<void> {
  const pres = new pptxgen();
  const colors = stylePack?.colors;
  const fonts = stylePack?.fonts?.[language === 'zh' ? 'zh' : 'en'];

  pres.defineLayout({ name: 'WIDE', width: 13.33, height: 7.5 });
  pres.layout = 'WIDE';
  pres.author = document.meta?.author || 'SolutionDesign';
  pres.title = document.meta?.title || '方案文档';

  const margin = { left: 0.8, right: 0.8, width: 11.7, top: 0.3 };

  // 封面
  const cover = pres.addSlide();
  cover.background = { color: hex(colors?.primary || '1A3C6E') };
  cover.addText(document.meta?.title || '方案文档', {
    x: 1.5, y: 2.5, w: 10.3, h: 1.2,
    fontSize: 36, bold: true, color: 'FFFFFF',
    fontFace: fonts?.heading || 'Microsoft YaHei', align: 'center',
  });
  if (document.meta?.author) {
    cover.addText(document.meta.author, {
      x: 1.5, y: 3.8, w: 10.3, h: 0.6,
      fontSize: 18, color: 'CCCCCC',
      fontFace: fonts?.body || 'Microsoft YaHei', align: 'center',
    });
  }
  cover.addText(new Date().toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US'), {
    x: 1.5, y: 4.5, w: 10.3, h: 0.5,
    fontSize: 14, color: 'AAAAAA',
    fontFace: fonts?.body || 'Microsoft YaHei', align: 'center',
  });

  for (let i = 0; i < (document.structure || []).length; i++) {
    const node = document.structure![i];
    const isSectionStart = node.type === 'chapter' || node.type === 'section' || i === 0;

    if (isSectionStart) {
      // 章节分隔页
      const divider = pres.addSlide();
      divider.background = { color: hex(colors?.secondary || '2E5A88') };
      divider.addText(node.title, {
        x: 1.5, y: 2.8, w: 10.3, h: 1,
        fontSize: 30, bold: true, color: 'FFFFFF',
        fontFace: fonts?.heading || 'Microsoft YaHei', align: 'center',
      });
      const depthLabel = node.type === 'chapter' ? '章节' : '小节';
      divider.addText(depthLabel, {
        x: 1.5, y: 3.9, w: 10.3, h: 0.5,
        fontSize: 14, color: 'CCCCCC',
        fontFace: fonts?.body || 'Microsoft YaHei', align: 'center',
      });
    }

    // 内容幻灯片
    const slide = pres.addSlide();
    slide.background = { color: hex(colors?.background || 'FFFFFF') };

    let y = margin.top;

    // 标题
    slide.addText(node.title, {
      x: margin.left, y, w: margin.width, h: 0.7,
      fontSize: 24, bold: true,
      color: hex(colors?.primary || '1A3C6E'),
      fontFace: fonts?.heading || 'Microsoft YaHei',
      align: 'left',
    });
    y += 0.85;

    // 底部装饰线
    slide.addShape(pres.ShapeType.rect, {
      x: margin.left, y: y - 0.05, w: 2, h: 0.04,
      fill: { color: hex(colors?.accent || '3B82F6') },
    });

    for (const block of node.contentBlocks || []) {
      if (y > 6.5) break;

      const textColor = hex(colors?.textPrimary || '333333');

      if (block.type === 'paragraph' && block.text) {
        slide.addText(block.text, {
          x: margin.left, y, w: margin.width, h: 0.5,
          fontSize: 14, color: textColor,
          fontFace: fonts?.body || 'Microsoft YaHei',
          align: 'left', lineSpacingMultiple: 1.4,
        });
        y += 0.55;
      } else if (block.type === 'bullets' && block.items) {
        const items = block.items.map(t => ({
          text: t,
          options: {
            bullet: { code: '2022', color: hex(colors?.primary || '1A3C6E') },
            fontSize: 13, color: textColor,
            fontFace: fonts?.body || 'Microsoft YaHei',
          },
        }));
        slide.addText(items, {
          x: margin.left + 0.2, y, w: margin.width - 0.2, h: Math.max(0.45 * block.items.length, 0.5),
          fontFace: fonts?.body || 'Microsoft YaHei',
          lineSpacingMultiple: 1.3, valign: 'top',
        });
        y += 0.45 * block.items.length + 0.15;
      } else if (block.type === 'table' && block.headers) {
        const headerRow = block.headers.map(h => ({
          text: h, options: {
            bold: true, color: 'FFFFFF', fontSize: 12,
            fill: { color: hex(colors?.primary || '1A3C6E') },
            align: 'center', valign: 'middle',
          },
        }));
        const dataRows = (block.rows || []).map(r => r.map(c => ({
          text: c, options: {
            fontSize: 11, color: textColor,
            align: 'center', valign: 'middle',
          },
        })));
        const allRows = [headerRow, ...dataRows] as any;
        slide.addTable(allRows, {
          x: margin.left, y, w: margin.width,
          fontSize: 12, colW: block.headers.map(() => margin.width / block.headers.length),
          border: { type: 'solid', pt: 0.5, color: 'D0D0D0' },
          rowH: [0.5, ...dataRows.map(() => 0.4)],
        });
        y += 0.5 + 0.4 * dataRows.length + 0.2;
      } else if (block.type === 'image' && 'base64' in block && block.base64) {
        // 图片占幻灯片主体区域
        const imgH = 4.5;
        slide.addImage({
          data: `data:image/png;base64,${block.base64}`,
          x: margin.left, y, w: margin.width, h: imgH,
        });
        if (block.caption) {
          slide.addText(block.caption, {
            x: margin.left, y: y + imgH + 0.05, w: margin.width, h: 0.35,
            fontSize: 11, color: '888888', italic: true,
            fontFace: fonts?.body || 'Microsoft YaHei', align: 'center',
          });
          y += imgH + 0.45;
        } else {
          y += imgH + 0.15;
        }
      } else if (block.type === 'callout') {
        const calloutColors: Record<string, string> = {
          info: 'DBEAFE', warning: 'FEF3C7', success: 'D1FAE5', danger: 'FEE2E2',
        };
        const calloutTextColors: Record<string, string> = {
          info: '1E40AF', warning: '92400E', success: '065F46', danger: '991B1B',
        };
        const bg = calloutColors[block.variant] || 'F3F4F6';
        const cText = calloutTextColors[block.variant] || '374151';
        slide.addShape(pres.ShapeType.roundRect, {
          x: margin.left, y, w: margin.width, h: 0.6,
          fill: { color: bg },
          rectRadius: 0.1,
        });
        slide.addText(block.text, {
          x: margin.left + 0.2, y, w: margin.width - 0.4, h: 0.6,
          fontSize: 13, color: cText,
          fontFace: fonts?.body || 'Microsoft YaHei', valign: 'middle',
        });
        y += 0.7;
      } else if (block.type === 'code' && block.code) {
        slide.addShape(pres.ShapeType.roundRect, {
          x: margin.left, y, w: margin.width, h: 0.6,
          fill: { color: 'F3F4F6' },
          rectRadius: 0.05,
        });
        slide.addText(block.code.slice(0, 200), {
          x: margin.left + 0.2, y, w: margin.width - 0.4, h: 0.6,
          fontSize: 11, color: '1F2937', fontFace: 'Consolas', valign: 'middle',
        });
        y += 0.7;
      } else if (block.type === 'placeholder') {
        slide.addShape(pres.ShapeType.roundRect, {
          x: margin.left, y, w: margin.width, h: 0.45,
          fill: { color: 'FEF9C3' },
          rectRadius: 0.05,
          line: { color: 'E6B800', width: 1, dashType: 'dash' },
        });
        slide.addText(`[${block.label || block.key}]`, {
          x: margin.left + 0.2, y, w: margin.width - 0.4, h: 0.45,
          fontSize: 12, color: '92400E', italic: true,
          fontFace: fonts?.body || 'Microsoft YaHei', valign: 'middle',
        });
        y += 0.55;
      }
    }

    // 页脚（页码、项目名称）
    slide.addText(`${document.meta?.title || ''} | ${i + 1}`, {
      x: margin.left, y: 7.0, w: margin.width, h: 0.35,
      fontSize: 9, color: 'AAAAAA',
      fontFace: fonts?.body || 'Microsoft YaHei',
      align: 'right',
    });
  }

  await pres.writeFile({ fileName: outputPath });
}
