import { useState } from 'react';
import axios from 'axios';

interface Props { projectId: string }

export default function ImagePanel({ projectId }: Props) {
  const [generating, setGenerating] = useState(false);
  const [prompts, setPrompts] = useState<any[]>([]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [error, setError] = useState('');

  // 图生图
  const [editAssetId, setEditAssetId] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const [editing, setEditing] = useState(false);
  const [editResult, setEditResult] = useState('');

  const generatePrompts = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await axios.post('/api/image/generate-prompts', { projectId });
      setPrompts(res.data.prompts || []);
      if (res.data.prompts?.length === 0) setError('文档中未找到可生成图片的内容');
    } catch (e: any) {
      setError(e.response?.data?.error || '生成提示词失败');
    }
    setGenerating(false);
  };

  const startGeneration = async () => {
    if (prompts.length === 0) return;
    setGenerating(true);
    setError('');
    try {
      const res = await axios.post('/api/image/generate', {
        projectId,
        prompts: prompts.map(p => ({ nodeId: p.nodeId, prompt: p.prompt, size: p.size })),
      });
      setBatchId(res.data.batchId);
      pollBatch(res.data.batchId);
    } catch (e: any) {
      setError(e.response?.data?.error || '生成失败');
      setGenerating(false);
    }
  };

  const pollBatch = async (id: string) => {
    const poll = async () => {
      try {
        const res = await axios.get(`/api/image/batch/${id}`);
        const p = res.data;
        setProgress({ completed: p.completed, total: p.total });
        if (p.status === 'running') setTimeout(poll, 2000);
        else { setGenerating(false); loadAssets(); }
      } catch { setGenerating(false); }
    };
    setTimeout(poll, 2000);
  };

  const loadAssets = async () => {
    try {
      const res = await axios.get(`/api/image/assets/${projectId}`);
      setAssets(res.data.assets || []);
    } catch (e) { console.error(e); }
  };

  const handleEdit = async () => {
    if (!editAssetId || !editPrompt.trim()) return;
    setEditing(true);
    setError('');
    setEditResult('');
    try {
      const res = await axios.post('/api/image/edit', {
        projectId, assetIds: [editAssetId], prompt: editPrompt,
      });
      setEditResult(res.data.b64);
      loadAssets();
    } catch (e: any) {
      setError(e.response?.data?.error || '编辑失败');
    }
    setEditing(false);
  };

  return (
    <div style={{ padding: 16 }}>
      <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>图片生成</h3>

      {/* 步骤1: 生成提示词 */}
      <div style={{ marginBottom: 16 }}>
        <button onClick={generatePrompts} disabled={generating} style={{
          width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: 6,
          cursor: generating ? 'not-allowed' : 'pointer', fontSize: 13,
          background: 'white', color: generating ? '#ccc' : '#333',
        }}>{generating ? '生成中...' : '1. 从文档生成图片提示词'}</button>
      </div>

      {prompts.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>找到 {prompts.length} 个图片位置</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflow: 'auto' }}>
            {prompts.map((p, i) => (
              <div key={i} style={{ padding: '6px 10px', background: '#f9f9f9', borderRadius: 4, fontSize: 12, border: '1px solid #eee' }}>
                <div style={{ color: '#999', fontSize: 11, marginBottom: 2 }}>#{i + 1}</div>
                <div style={{ color: '#333', lineHeight: 1.5 }}>{p.prompt.slice(0, 120)}...</div>
              </div>
            ))}
          </div>
          <button onClick={startGeneration} disabled={generating} style={{
            width: '100%', padding: '10px', marginTop: 12, border: 'none', borderRadius: 6,
            cursor: generating ? 'not-allowed' : 'pointer',
            background: generating ? '#ccc' : '#1a73e8', color: 'white', fontSize: 14, fontWeight: 500,
          }}>
            {generating ? (progress ? `生成中 ${progress.completed}/${progress.total}` : '生成中...') : `2. 批量生成 ${prompts.length} 张图片`}
          </button>
        </div>
      )}

      {error && (
        <div style={{ padding: '8px 12px', background: '#fce8e6', borderRadius: 4, fontSize: 13, color: '#c5221f', marginBottom: 12 }}>
          {error}
        </div>
      )}

      {/* 图生图 */}
      <div style={{ marginBottom: 16, borderTop: '1px solid #eee', paddingTop: 12 }}>
        <h4 style={{ fontSize: 13, fontWeight: 500, marginBottom: 8, color: '#333' }}>图生图 / 编辑</h4>
        <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
          <select value={editAssetId} onChange={e => setEditAssetId(e.target.value)} style={{
            flex: 1, padding: '6px 8px', border: '1px solid #d0d0d0', borderRadius: 6, fontSize: 12,
          }}>
            <option value="">选择已有图片...</option>
            {assets.map(a => (
              <option key={a.id} value={a.id}>{a.title || a.id.slice(0, 8)}</option>
            ))}
          </select>
        </div>
        <input value={editPrompt} onChange={e => setEditPrompt(e.target.value)} placeholder="描述编辑内容，如：改为蓝色色调、添加标题文字..." style={{
          width: '100%', padding: '6px 8px', border: '1px solid #d0d0d0', borderRadius: 6, fontSize: 12,
          outline: 'none', marginBottom: 6, boxSizing: 'border-box',
        }} />
        <button onClick={handleEdit} disabled={editing || !editAssetId || !editPrompt.trim()} style={{
          padding: '6px 14px', background: editing ? '#ccc' : '#e8f0fe', color: editing ? '#999' : '#1a73e8',
          border: '1px solid #c4d8f7', borderRadius: 6, fontSize: 12, cursor: editing ? 'not-allowed' : 'pointer',
        }}>{editing ? '编辑中...' : '提交编辑'}</button>
        {editResult && (
          <div style={{ marginTop: 8 }}>
            <img src={`data:image/png;base64,${editResult}`} alt="编辑结果" style={{ maxWidth: '100%', borderRadius: 6, border: '1px solid #eee' }} />
          </div>
        )}
      </div>

      {/* 已生成图片 */}
      {assets.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>已生成图片 ({assets.length})</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {assets.map((a: any) => (
              <div key={a.id} style={{
                background: '#f5f5f5', borderRadius: 6, overflow: 'hidden',
                border: '1px solid #eee', cursor: 'pointer', position: 'relative',
              }}
                onClick={() => {
                  setEditAssetId(a.id);
                }}
              >
                <img
                  src={`/api/image/file/${a.id}`}
                  alt={a.title || a.id}
                  style={{ width: '100%', height: 80, objectFit: 'cover' }}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <div style={{ padding: '4px 6px', fontSize: 10, color: '#999' }}>
                  {a.title || a.id.slice(0, 8)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {assets.length === 0 && prompts.length === 0 && !editResult && (
        <p style={{ fontSize: 13, color: '#ccc', textAlign: 'center', padding: 20 }}>
          点击上方按钮从文档内容生成图片提示词，然后批量生成图片
        </p>
      )}
    </div>
  );
}
