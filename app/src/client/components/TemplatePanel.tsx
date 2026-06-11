import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

interface Template {
  id: string; name: string; type: string; grading: any; createdAt: number;
}

interface Props { projectId: string; onApplied: () => void }

export default function TemplatePanel({ projectId, onApplied }: Props) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/template');
      setTemplates(res.data.templates || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      await axios.post('/api/template/upload', fd);
      load();
    } catch (e: any) {
      alert(e.response?.data?.error || '上传失败');
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const viewDetail = async (id: string) => {
    setSelected(id);
    try {
      const res = await axios.get(`/api/template/${id}`);
      setDetail(res.data);
    } catch { setDetail(null); }
  };

  const applyTemplate = async (templateId: string) => {
    setApplying(templateId);
    try {
      await axios.post(`/api/project/${projectId}/update`, { templateId });
      onApplied();
    } catch (e: any) {
      alert(e.response?.data?.error || '应用失败');
    }
    setApplying(null);
  };

  const gradeColors: Record<string, string> = {
    perfect: '#34a853', good: '#1a73e8', fair: '#fbbc04', basic: '#ea4335',
  };

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 13, color: '#666', fontWeight: 500 }}>模板 ({templates.length})</span>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".pptx,.docx,.xlsx"
            onChange={handleUpload}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            style={{
              padding: '4px 12px', fontSize: 12, background: uploading ? '#ccc' : '#1a73e8',
              color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer',
            }}
          >{uploading ? '上传中...' : '上传模板'}</button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>加载中...</p>
      ) : templates.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <p style={{ color: '#ccc', fontSize: 13, marginBottom: 12 }}>暂无模板</p>
          <p style={{ color: '#bbb', fontSize: 12 }}>上传 PPTX/DOCX/XLSX 文件作为模板</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {templates.map(t => {
            const g = t.grading ? (typeof t.grading === 'string' ? JSON.parse(t.grading) : t.grading) : null;
            return (
              <div key={t.id} style={{
                padding: '8px 12px', background: 'white', borderRadius: 6,
                border: `1px solid ${selected === t.id ? '#1a73e8' : '#eee'}`,
                cursor: 'pointer', fontSize: 13,
              }}
                onClick={() => viewDetail(t.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 500, color: '#333' }}>{t.name}</div>
                    <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>{t.type} · {new Date(t.createdAt).toLocaleDateString()}</div>
                  </div>
                  {g && (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: 8, fontSize: 11,
                        background: (gradeColors[g.level] || '#999') + '20',
                        color: gradeColors[g.level] || '#999', fontWeight: 500,
                      }}>
                        {g.level} {g.coverage}%
                      </span>
                      <button
                        onClick={e => { e.stopPropagation(); applyTemplate(t.id); }}
                        disabled={applying === t.id}
                        style={{
                          padding: '2px 8px', fontSize: 11, background: '#34a853',
                          color: 'white', border: 'none', borderRadius: 3, cursor: 'pointer',
                        }}
                      >{applying === t.id ? '...' : '应用'}</button>
                    </div>
                  )}
                </div>

                {selected === t.id && detail && detail.id === t.id && (
                  <div style={{ marginTop: 8, padding: 8, background: '#f9f9f9', borderRadius: 4, fontSize: 12 }}>
                    <div style={{ color: '#666', marginBottom: 4 }}>
                      布局: {detail.parsedData?.layouts?.length || 0} 个 |
                      占位符: {detail.parsedData?.placeholders?.length || 0} 个 |
                      主题色: {detail.parsedData?.theme ? '✓' : '✗'} |
                      字体: {detail.parsedData?.fonts?.heading || '-'}/{detail.parsedData?.fonts?.body || '-'}
                    </div>
                    {detail.grading?.warnings?.length > 0 && (
                      <div style={{ color: '#fbbc04' }}>
                        {detail.grading.warnings.map((w: string, i: number) => <div key={i}>⚠ {w}</div>)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
