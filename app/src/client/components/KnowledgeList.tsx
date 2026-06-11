import { useState, useEffect } from 'react';
import axios from 'axios';

interface Chunk {
  id: string; source: string; content: string; position: number; createdAt: number;
}

interface Props { projectId: string }

export default function KnowledgeList({ projectId }: Props) {
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadChunks = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/knowledge/${projectId}`);
      setChunks(res.data.chunks || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { loadChunks(); }, [projectId]);

  const deleteChunk = async (id: string) => {
    setDeleting(id);
    try {
      await axios.delete(`/api/knowledge/${id}`);
      setChunks(prev => prev.filter(c => c.id !== id));
    } catch (e: any) {
      alert(e.response?.data?.error || '删除失败');
    }
    setDeleting(null);
  };

  const groupBySource = () => {
    const groups: Record<string, Chunk[]> = {};
    for (const c of chunks) {
      if (!groups[c.source]) groups[c.source] = [];
      groups[c.source].push(c);
    }
    return groups;
  };

  const groups = groupBySource();

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 13, color: '#666', fontWeight: 500 }}>
          知识库 ({chunks.length} 片段)
        </span>
        <button
          onClick={loadChunks}
          disabled={loading}
          style={{
            padding: '2px 8px', fontSize: 11, background: 'transparent', color: '#1a73e8',
            border: '1px solid #1a73e8', borderRadius: 4, cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >刷新</button>
      </div>

      {loading ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>加载中...</p>
      ) : chunks.length === 0 ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>
          暂无知识数据，在上方拖入文件或粘贴文本
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {Object.entries(groups).map(([source, items]) => (
            <div key={source} style={{ border: '1px solid #eee', borderRadius: 6, overflow: 'hidden' }}>
              <div style={{
                padding: '6px 10px', background: '#fafafa', fontSize: 12, color: '#666',
                borderBottom: '1px solid #eee', display: 'flex', justifyContent: 'space-between',
              }}>
                <span>{source}</span>
                <span style={{ color: '#999' }}>{items.length} 片段</span>
              </div>
              {items.map(chunk => (
                <div key={chunk.id} style={{ borderBottom: '1px solid #f5f5f5' }}>
                  <div
                    onClick={() => setExpanded(expanded === chunk.id ? null : chunk.id)}
                    style={{
                      padding: '6px 10px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', fontSize: 12, color: '#555',
                    }}
                  >
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      #{chunk.position + 1}: {chunk.content.slice(0, 60)}
                    </span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span style={{ fontSize: 10, color: '#999' }}>
                        {new Date(chunk.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        onClick={e => { e.stopPropagation(); deleteChunk(chunk.id); }}
                        disabled={deleting === chunk.id}
                        style={{
                          padding: '1px 6px', fontSize: 11, background: 'transparent',
                          color: '#e53935', border: '1px solid #e53935', borderRadius: 3, cursor: 'pointer',
                        }}
                      >{deleting === chunk.id ? '...' : '删除'}</button>
                    </div>
                  </div>
                  {expanded === chunk.id && (
                    <div style={{ padding: '6px 10px', background: '#fafafa', fontSize: 12, color: '#333', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                      {chunk.content}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
