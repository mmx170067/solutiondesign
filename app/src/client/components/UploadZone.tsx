import { useState, useRef } from 'react';
import axios from 'axios';

interface Props { projectId: string }

export default function UploadZone({ projectId }: Props) {
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState<'knowledge' | 'template' | 'image'>('knowledge');
  const [pasteText, setPasteText] = useState('');
  const [result, setResult] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    setResult(null);
    const formData = new FormData();
    for (const f of files) formData.append('files', f);

    try {
      if (uploadType === 'knowledge') {
        formData.append('projectId', projectId);
        const res = await axios.post('/api/knowledge/ingest', formData);
        setResult({ type: 'success', message: `知识已入库: ${res.data.totalChunks} 个片段` });
      } else if (uploadType === 'template') {
        // upload single file for template
        const fd = new FormData();
        fd.append('file', files[0]);
        const res = await axios.post('/api/template/upload', fd);
        setResult({
          type: 'success',
          message: `模板解析完成: ${res.data.grading.level} (${res.data.grading.coverage}%)`,
          detail: res.data.grading,
        });
      } else if (uploadType === 'image') {
        setResult({ type: 'info', message: `已上传 ${files.length} 张图片（素材暂存）` });
      }
    } catch (e: any) {
      setResult({ type: 'error', message: e.response?.data?.error || '上传失败' });
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handlePaste = async () => {
    if (!pasteText.trim()) return;
    setUploading(true);
    setResult(null);
    try {
      const res = await axios.post('/api/knowledge/ingest', { projectId, text: pasteText });
      setResult({ type: 'success', message: `粘贴文本已入库: ${res.data.totalChunks} 个片段` });
      setPasteText('');
    } catch (e: any) {
      setResult({ type: 'error', message: e.response?.data?.error || '入库失败' });
    }
    setUploading(false);
  };

  return (
    <div style={{ padding: 12, borderBottom: '1px solid #eee', background: '#fafafa' }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {(['knowledge', 'template', 'image'] as const).map(type => (
          <button
            key={type}
            onClick={() => setUploadType(type)}
            style={{
              padding: '4px 12px', fontSize: 12, border: '1px solid #ddd', borderRadius: 12,
              background: uploadType === type ? '#1a73e8' : 'white',
              color: uploadType === type ? 'white' : '#666', cursor: 'pointer',
            }}
          >
            {type === 'knowledge' ? '📚 知识' : type === 'template' ? '📄 模板' : '🖼️ 图片'}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          ref={fileRef}
          type="file"
          onChange={handleFileUpload}
          multiple={uploadType !== 'template'}
          accept={
            uploadType === 'knowledge' ? '.txt,.md,.pdf,.docx' :
            uploadType === 'template' ? '.pptx,.docx' :
            '.png,.jpg,.jpeg,.webp'
          }
          style={{ flex: 1, fontSize: 12 }}
        />
        {uploadType === 'knowledge' && (
          <div style={{ display: 'flex', gap: 4, flex: 1 }}>
            <textarea
              value={pasteText}
              onChange={e => setPasteText(e.target.value)}
              placeholder="或粘贴文本..."
              rows={1}
              style={{ flex: 1, fontSize: 12, padding: '4px 8px', borderRadius: 4, border: '1px solid #ddd', resize: 'none' }}
            />
            <button onClick={handlePaste} disabled={uploading} style={smallBtnStyle}>入库</button>
          </div>
        )}
      </div>

      {result && (
        <div style={{ marginTop: 8, padding: '6px 12px', borderRadius: 4, fontSize: 12,
          background: result.type === 'success' ? '#e6f4ea' : result.type === 'error' ? '#fce8e6' : '#e8f0fe',
          color: result.type === 'success' ? '#137333' : result.type === 'error' ? '#c5221f' : '#1a73e8',
        }}>
          {result.message}
          {result.detail && (
            <div style={{ marginTop: 4, fontSize: 11, color: '#666' }}>
              级别: {result.detail.level} | 覆盖率: {result.detail.coverage}%
              {result.detail.warnings?.length > 0 && (
                <div>{result.detail.warnings.map((w: string, i: number) => <div key={i}>⚠ {w}</div>)}</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const smallBtnStyle: React.CSSProperties = {
  padding: '4px 12px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: 4, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
};
