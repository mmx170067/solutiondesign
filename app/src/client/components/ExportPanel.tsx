import { useState } from 'react';
import axios from 'axios';

interface Props { projectId: string; projectName: string }

export default function ExportPanel({ projectId, projectName }: Props) {
  const [formats, setFormats] = useState<string[]>(['pptx', 'docx']);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<{ batchId: string; files: any[] } | null>(null);
  const [error, setError] = useState('');
  const [humanizeEnabled, setHumanizeEnabled] = useState(true);

  const toggleFormat = (fmt: string) => {
    setFormats(prev => prev.includes(fmt) ? prev.filter(f => f !== fmt) : [...prev, fmt]);
  };

  const handleExport = async () => {
    if (formats.length === 0) return;
    setExporting(true);
    setError('');
    setResult(null);
    try {
      const res = await axios.post('/api/render/export', { projectId, formats });
      setResult(res.data);
    } catch (e: any) {
      setError(e.response?.data?.error || '导出失败');
    }
    setExporting(false);
  };

  const downloadFile = (filename: string) => {
    if (!result) return;
    const token = localStorage.getItem('sd_access_token');
    const url = `/api/render/download/${projectId}/${result.batchId}/${encodeURIComponent(filename)}`;
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('Authorization', `Bearer ${token}`);
    a.download = filename;
    a.click();
  };

  const fmtLabels: Record<string, string> = {
    pptx: 'PPT',
    docx: 'Word',
    xlsx: 'Excel',
  };

  return (
    <div style={{ padding: 16 }}>
      <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>导出文档</h3>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 12, color: '#666', display: 'block', marginBottom: 8 }}>选择格式</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {['pptx', 'docx', 'xlsx'].map(fmt => (
            <button
              key={fmt}
              onClick={() => toggleFormat(fmt)}
              style={{
                padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontSize: 13,
                background: formats.includes(fmt) ? '#1a73e8' : 'white',
                color: formats.includes(fmt) ? 'white' : '#333',
                border: `1px solid ${formats.includes(fmt) ? '#1a73e8' : '#ddd'}`,
                transition: 'all 0.15s',
              }}
            >{fmtLabels[fmt] || fmt.toUpperCase()}</button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#666', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={humanizeEnabled}
            onChange={e => setHumanizeEnabled(e.target.checked)}
          />
          启用去AI化（移除营销用语）
        </label>
      </div>

      <button
        onClick={handleExport}
        disabled={exporting || formats.length === 0}
        style={{
          width: '100%', padding: '10px', border: 'none', borderRadius: 6, cursor: exporting ? 'not-allowed' : 'pointer',
          background: exporting ? '#ccc' : '#34a853', color: 'white', fontSize: 14, fontWeight: 500,
        }}
      >
        {exporting ? '导出中...' : `导出 ${formats.map(f => fmtLabels[f]).join(' + ')}`}
      </button>

      {error && (
        <div style={{ marginTop: 12, padding: '8px 12px', background: '#fce8e6', borderRadius: 4, fontSize: 13, color: '#c5221f' }}>
          {error}
        </div>
      )}

      {result && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 13, color: '#34a853', marginBottom: 8 }}>✅ 导出完成</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {result.files.map((f: any) => (
              <div
                key={f.filename}
                onClick={() => downloadFile(f.filename)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '8px 12px', background: 'white', borderRadius: 6,
                  border: '1px solid #eee', cursor: 'pointer', fontSize: 13,
                }}
              >
                <span>📄 {f.filename}</span>
                <span style={{ color: '#999', fontSize: 12 }}>
                  {(f.size / 1024).toFixed(1)} KB
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
