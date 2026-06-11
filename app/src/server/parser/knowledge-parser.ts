import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import fs from 'fs';

export async function parseKnowledgeFile(filePath: string, ext: string): Promise<string> {
  const lower = ext.toLowerCase();
  if (['.txt', '.md'].includes(lower)) {
    return fs.readFileSync(filePath, 'utf-8');
  }
  if (lower === '.docx') {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }
  if (lower === '.pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  }
  throw new Error(`不支持的文件类型: ${ext}`);
}
