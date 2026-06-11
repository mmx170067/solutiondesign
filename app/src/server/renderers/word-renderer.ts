import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, AlignmentType,
  ImageRun, Header, Footer, convertInchesToTwip,
} from 'docx';
import fs from 'fs';
import type { UnifiedDocument, UnifiedStylePack } from '@solutiondesign/shared';

function hex6(c: string | undefined): string {
  return (c || '000000').replace('#', '');
}

export async function renderWord(
  document: UnifiedDocument,
  stylePack: UnifiedStylePack | null,
  _template: any,
  outputPath: string,
  language: string = 'zh'
): Promise<void> {
  const colors = stylePack?.colors;
  const fonts = stylePack?.fonts?.[language === 'zh' ? 'zh' : 'en'];
  const heading = fonts?.heading || 'Microsoft YaHei';
  const body = fonts?.body || 'Microsoft YaHei';
  const primary = hex6(colors?.primary || '1A3C6E');

  const children: any[] = [];

  // 封面
  children.push(new Paragraph({ spacing: { before: 4000 } }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({
      text: document.meta?.title || '方案文档', bold: true, size: 56,
      font: heading, color: primary,
    })],
  }));
  if (document.meta?.author) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { before: 500 },
      children: [new TextRun({
        text: document.meta.author, size: 28,
        color: '666666', font: body,
      })],
    }));
  }
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 300 },
    children: [new TextRun({
      text: new Date().toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US'),
      size: 24, color: '999999', font: body,
    })],
  }));
  children.push(new Paragraph({ children: [new TextRun({ text: '' })], pageBreakBefore: true }));

  // 目录页
  children.push(new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { after: 200 },
    children: [new TextRun({ text: language === 'zh' ? '目录' : 'Table of Contents', font: heading, color: primary })],
  }));
  children.push(new Paragraph({
    spacing: { after: 100 },
    children: [new TextRun({
      text: language === 'zh' ? '（请在 Word 中右键更新目录域）' : '(Right-click to update TOC field in Word)',
      italics: true, size: 20, color: '999999', font: body,
    })],
  }));

  // 构建目录条目
  const tocEntries: { text: string; level: number }[] = [];
  for (const node of document.structure || []) {
    const level = node.renderHints?.word?.headingLevel || 1;
    tocEntries.push({ text: node.title || '', level });
  }
  for (const entry of tocEntries) {
    const indent = (entry.level - 1) * 0.3;
    children.push(new Paragraph({
      spacing: { after: 60 },
      indent: { left: convertInchesToTwip(indent) },
      children: [new TextRun({
        text: entry.text, size: 22, font: body,
        color: entry.level <= 2 ? primary : '333333',
        bold: entry.level <= 2,
      })],
    }));
  }
  children.push(new Paragraph({ children: [new TextRun({ text: '' })], pageBreakBefore: true }));

  // 正文
  for (let i = 0; i < (document.structure || []).length; i++) {
    const node = document.structure![i];
    const level = node.renderHints?.word?.headingLevel || 1;
    const headingMap: Record<number, any> = {
      1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3,
      4: HeadingLevel.HEADING_4, 5: HeadingLevel.HEADING_5, 6: HeadingLevel.HEADING_6,
    };

    if (node.title) {
      children.push(new Paragraph({
        heading: headingMap[level] || HeadingLevel.HEADING_1,
        spacing: { before: level <= 2 ? 300 : 200, after: 150 },
        children: [new TextRun({
          text: node.title, font: heading, color: primary,
          bold: true,
        })],
      }));
    }

    for (const block of node.contentBlocks || []) {
      if (block.type === 'paragraph' && block.text) {
        children.push(new Paragraph({
          spacing: { after: 120, line: 360 },
          indent: { firstLine: convertInchesToTwip(0.3) },
          children: [new TextRun({
            text: block.text, size: 22, font: body, color: '333333',
          })],
        }));
      } else if (block.type === 'bullets' && block.items) {
        for (const item of block.items) {
          children.push(new Paragraph({
            spacing: { after: 80 },
            bullet: { level: 0 },
            children: [new TextRun({
              text: item, size: 22, font: body, color: '333333',
            })],
          }));
        }
      } else if (block.type === 'table' && block.headers) {
        const colWidth = 100 / block.headers.length;
        children.push(new Table({
          rows: [
            new TableRow({
              tableHeader: true,
              children: block.headers.map(h => new TableCell({
                width: { size: colWidth, type: WidthType.PERCENTAGE },
                shading: { type: 'clear', fill: primary, color: 'auto' },
                verticalAlign: 'center',
                children: [new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({
                    text: h, bold: true, size: 20, color: 'FFFFFF', font: body,
                  })],
                })],
              })),
            }),
            ...(block.rows || []).map(row => new TableRow({
              children: row.map(c => new TableCell({
                width: { size: colWidth, type: WidthType.PERCENTAGE },
                children: [new Paragraph({
                  spacing: { after: 40 },
                  children: [new TextRun({
                    text: c, size: 20, font: body, color: '333333',
                  })],
                })],
              })),
            })),
          ],
          width: { size: 100, type: WidthType.PERCENTAGE },
        }));
        children.push(new Paragraph({ spacing: { after: 120 } }));
      } else if (block.type === 'image' && 'base64' in block && block.base64) {
        const imgBuffer = Buffer.from(block.base64, 'base64');
        children.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 120, after: 60 },
          children: [new ImageRun({
            data: imgBuffer,
            transformation: { width: 400, height: 250 },
          } as any)],
        }));
        if (block.caption) {
          children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [new TextRun({
              text: block.caption, size: 18, color: '888888',
              italics: true, font: body,
            })],
          }));
        }
      } else if (block.type === 'callout') {
        const calloutBg: Record<string, string> = {
          info: 'DBEAFE', warning: 'FEF3C7', success: 'D1FAE5', danger: 'FEE2E2',
        };
        const calloutText: Record<string, string> = {
          info: '1E40AF', warning: '92400E', success: '065F46', danger: '991B1B',
        };
        children.push(new Paragraph({
          spacing: { before: 80, after: 80 },
          indent: { left: convertInchesToTwip(0.3), right: convertInchesToTwip(0.3) },
          children: [new TextRun({
            text: block.text, size: 21, font: body,
            color: calloutText[block.variant] || '374151',
            bold: true,
          })],
        }));
      } else if (block.type === 'code' && block.code) {
        children.push(new Paragraph({
          spacing: { before: 80, after: 80 },
          indent: { left: convertInchesToTwip(0.3) },
          children: [new TextRun({
            text: block.code.slice(0, 500), size: 18,
            font: 'Consolas', color: '1F2937',
          })],
        }));
      } else if (block.type === 'placeholder') {
        children.push(new Paragraph({
          spacing: { before: 60, after: 60 },
          children: [new TextRun({
            text: `[${block.label || block.key}]`,
            italics: true, color: 'B8860B', size: 21, font: body,
          })],
        }));
      }
    }
  }

  // 页脚信息
  const footerText = `${document.meta?.title || ''} | ${new Date().toLocaleDateString()}`;

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: body, size: 22, color: '333333' },
          paragraph: { spacing: { after: 120 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1440, right: 1200, bottom: 1200, left: 1200 },
        },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({
              text: document.meta?.title || '', size: 16, color: '999999', font: body,
            })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({
              text: footerText, size: 16, color: '999999', font: body,
            })],
          })],
        }),
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);
}
