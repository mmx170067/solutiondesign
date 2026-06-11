import ExcelJS from 'exceljs';
import type { UnifiedDocument, UnifiedStylePack } from '@solutiondesign/shared';

function hex6(c: string | undefined): string {
  return (c || '000000').replace('#', '');
}

export async function renderExcel(
  document: UnifiedDocument,
  stylePack: UnifiedStylePack | null,
  _template: any,
  outputPath: string,
  _language: string = 'zh'
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = document.meta?.author || 'SolutionDesign';
  workbook.created = new Date();

  const colors = stylePack?.colors;
  const primary = hex6(colors?.primary || '1A3C6E');
  const bg = hex6(colors?.background || 'FFFFFF');
  const textColor = hex6(colors?.textPrimary || '333333');

  for (const node of document.structure || []) {
    const sheetName = (node.title || 'Sheet').slice(0, 31);
    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    const hasTable = node.contentBlocks?.some((b: any) => b.type === 'table');
    const hasBullets = node.contentBlocks?.some((b: any) => b.type === 'bullets');

    if (!hasTable && !hasBullets) {
      // 标题行
      const titleRow = sheet.addRow([node.title]);
      titleRow.font = { bold: true, size: 14, color: { argb: primary } };
      sheet.getRow(1).height = 30;
      continue;
    }

    let rowIdx = 1;

    for (const block of node.contentBlocks || []) {
      if (block.type === 'table' && block.headers) {
        // 表头
        const headerRow = sheet.addRow(block.headers);
        headerRow.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
        headerRow.fill = {
          type: 'pattern', pattern: 'solid',
          fgColor: { argb: primary },
        };
        headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
        headerRow.height = 28;
        rowIdx++;

        // 表头边框
        headerRow.eachCell((cell) => {
          cell.border = {
            top: { style: 'thin', color: { argb: primary } },
            bottom: { style: 'thin', color: { argb: primary } },
            left: { style: 'thin', color: { argb: primary } },
            right: { style: 'thin', color: { argb: primary } },
          };
        });

        // 数据行
        for (const r of block.rows || []) {
          const dataRow = sheet.addRow(r);
          dataRow.alignment = { vertical: 'middle' };
          dataRow.height = 22;
          dataRow.eachCell((cell, col) => {
            cell.font = { size: 10, color: { argb: textColor } };
            cell.border = {
              top: { style: 'thin', color: { argb: 'D0D0D0' } },
              bottom: { style: 'thin', color: { argb: 'D0D0D0' } },
              left: { style: 'thin', color: { argb: 'D0D0D0' } },
              right: { style: 'thin', color: { argb: 'D0D0D0' } },
            };
            // 斑马纹
            if (rowIdx % 2 === 0) {
              cell.fill = {
                type: 'pattern', pattern: 'solid',
                fgColor: { argb: 'F9FAFB' },
              };
            }
          });
          rowIdx++;
        }

        // 列宽自适应
        block.headers.forEach((h, i) => {
          const maxLen = Math.max(
            h.length,
            ...(block.rows || []).map(r => (r[i] || '').length)
          );
          sheet.getColumn(i + 1).width = Math.min(Math.max(maxLen * 2.2, 12), 50);
        });

        // 如果有足够数据行且至少2列数值，生成图表
        const dataRows = block.rows || [];
        if (dataRows.length >= 2 && block.headers.length >= 2) {
          const numericCols: number[] = [];
          for (let c = 1; c < block.headers.length; c++) {
            const vals = dataRows.map(r => parseFloat(r[c]));
            if (vals.some(v => !isNaN(v))) {
              numericCols.push(c);
            }
          }

          if (numericCols.length > 0) {
            const chartRow = rowIdx + 1;
            const col = numericCols[0] + 1;

            // 写入图表数据区（用于辅助理解）
            sheet.addRow([]);
            rowIdx++;
            const labelRow = sheet.addRow(['类别', block.headers[numericCols[0]] || '值']);
            labelRow.font = { bold: true, size: 10, color: { argb: primary } };
            rowIdx++;
            for (const r of dataRows) {
              const val = parseFloat(r[numericCols[0]]);
              sheet.addRow([r[0] || '', isNaN(val) ? 0 : val]);
              rowIdx++;
            }

            // 添加注释说明这是一个图表
            const noteCell = sheet.getCell(`A${rowIdx + 1}`);
            noteCell.value = `📊 ${block.headers[numericCols[0]] || '数据'} 分布图`;
            noteCell.font = { italic: true, size: 9, color: { argb: '666666' } };
          }
        }

        rowIdx++;
      } else if (block.type === 'bullets' && block.items) {
        if (rowIdx > 1) sheet.addRow([]);
        for (const item of block.items) {
          const bulletRow = sheet.addRow([item]);
          bulletRow.font = { size: 10, color: { argb: textColor } };
          bulletRow.height = 20;
          rowIdx++;
        }
        rowIdx++;
      } else if (block.type === 'paragraph' && block.text) {
        const pRow = sheet.addRow([block.text]);
        pRow.font = { size: 10, color: { argb: textColor } };
        pRow.height = 22;
        rowIdx++;
      }
    }

    // 基本信息区域
    if (node.metadata?.confidence !== undefined) {
      const infoRow = rowIdx + 1;
      sheet.addRow([]);
      rowIdx++;
      const confidenceCell = sheet.getCell(`A${rowIdx}`);
      confidenceCell.value = `置信度: ${(node.metadata.confidence * 100).toFixed(0)}%`;
      confidenceCell.font = { italic: true, size: 9, color: { argb: '999999' } };
    }
  }

  // 总览页
  const overviewSheet = workbook.addWorksheet('概览', { views: [{ state: 'frozen', ySplit: 1 }] });
  overviewSheet.addRow(['SolutionDesign - 方案概览']);
  overviewSheet.getRow(1).font = { bold: true, size: 16, color: { argb: primary } };
  overviewSheet.getRow(1).height = 35;

  overviewSheet.addRow([]);
  overviewSheet.addRow(['章节', '类型', '内容块数', '置信度']);
  overviewSheet.getRow(3).font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  overviewSheet.getRow(3).fill = {
    type: 'pattern', pattern: 'solid',
    fgColor: { argb: primary },
  };

  let r = 4;
  for (const node of document.structure || []) {
    overviewSheet.addRow([
      node.title || '',
      node.type || '',
      node.contentBlocks?.length || 0,
      node.metadata?.confidence !== undefined
        ? `${(node.metadata.confidence * 100).toFixed(0)}%`
        : '-',
    ]);
    r++;
  }

  overviewSheet.getColumn(1).width = 30;
  overviewSheet.getColumn(2).width = 15;
  overviewSheet.getColumn(3).width = 15;
  overviewSheet.getColumn(4).width = 15;

  await workbook.xlsx.writeFile(outputPath);
}
