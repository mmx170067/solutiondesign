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

  // 生成提示词
  const generatePrompts = async () => {
    setGenerating(true);
    setError('');
    try {
      const res = await axios.post('/api/image/generate-prompts', { projectId });
      setPrompts(res.data.prompts || []);
      if (res.data.prompts?.length === 0) {
        setError('文档中未找到可生成图片的内容');
      }
    } catch (e: any) {
      setError(e.response?.data?.error || '生成提示词失败');
    }
    setGenerating(false);
  };

  // 批量生图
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
      // 轮询进度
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
        if (p.status === 'running') {
          setTimeout(poll, 2000);
        } else {
          setGenerating(false);
          loadAssets();
        }
      } catch {
        setGenerating(false);
      }
    };
    setTimeout(poll, 2000);
  };

  const loadAssets = async () => {
    try {
      const res = await axios.get(`/api/image/assets/${projectId}`);
      setAssets(res.data.assets || []);
    } catch (e) { console.error(e); }
  };

  return (
    <div style={{ padding: 16 }}>
      <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>图片生成</h3>

      {/* 步骤1: 生成提示词 */}
      <div style={{ marginBottom: 16 }}>
        <button
          onClick={generatePrompts}
          disabled={generating}
          style={{
            width: '100%', padding: '8px', border: '1px solid #ddd', borderRadius: 6,
            cursor: generating ? 'not-allowed' : 'pointer', fontSize: 13,
            background: 'white', color: generating ? '#ccc' : '#333',
          }}
        >
          {generating ? '生成中...' : '1. 从文档生成图片提示词'}
        </button>
      </div>

      {/* 提示词列表 */}
      {prompts.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
            找到 {prompts.length} 个图片位置
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflow: 'auto' }}>
            {prompts.map((p, i) => (
              <div key={i} style={{
                padding: '6px 10px', background: '#f9f9f9', borderRadius: 4, fontSize: 12,
                border: '1px solid #eee',
              }}>
                <div style={{ color: '#999', fontSize: 11, marginBottom: 2 }}>#{i + 1}</div>
                <div style={{ color: '#333', lineHeight: 1.5 }}>{p.prompt.slice(0, 120)}...</div>
              </div>
            ))}
          </div>

          <button
            onClick={startGeneration}
            disabled={generating}
            style={{
              width: '100%', padding: '10px', marginTop: 12, border: 'none', borderRadius: 6,
              cursor: generating ? 'not-allowed' : 'pointer',
              background: generating ? '#ccc' : '#1a73e8', color: 'white', fontSize: 14, fontWeight: 500,
            }}
          >
            {generating
              ? progress ? `生成中 ${progress.completed}/${progress.total}` : '生成中...'
              : `2. 批量生成 ${prompts.length} 张图片`
            }
          </button>
        </div>
      )}

      {error && (
        <div style={{ padding: '8px 12px', background: '#fce8e6', borderRadius: 4, fontSize: 13, color: '#c5221f', marginBottom: 12 }}>
          {error}
        </div>
      )}

      {/* 已生成图片 */}
      {assets.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>已生成图片 ({assets.length})</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {assets.slice(0, 6).map((a: any) => (
              <div key={a.id} style={{
                background: '#f5f5f5', borderRadius: 6, overflow: 'hidden',
                border: '1px solid #eee', cursor: 'pointer',
              }}
                onClick={() => window.open(`/api/image/file/${a.id}`, '_blank')}
              >
                <div style={{
                  height: 80, background: '#e0e0e0', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24,
                }}>🖼️</div>
                <div style={{ padding: '4px 6px', fontSize: 10, color: '#999' }}>
                  {a.title || a.id.slice(0, 8)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {assets.length === 0 && prompts.length === 0 && (
        <p style={{ fontSize: 13, color: '#ccc', textAlign: 'center', padding: 20 }}>
          点击上方按钮从文档内容生成图片提示词，然后批量生成图片
        </p>
      )}
    </div>
  );
}
