import { useState, useEffect } from 'react';
import axios from 'axios';

interface Snapshot {
  id: string; stage: string; createdAt: number;
}

const STAGE_LABELS: Record<string, string> = {
  ideation: '构思', outline: '大纲', content: '内容',
  prompts: '提示词', images: '生图', render: '导出',
};

interface Props { projectId: string; onRestore: () => void }

export default function SnapshotPanel({ projectId, onRestore }: Props) {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);

  useEffect(() => { load(); }, [projectId]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/project/${projectId}/snapshots`);
      setSnapshots(res.data.snapshots || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const restore = async (snapshotId: string) => {
    setRestoring(snapshotId);
    try {
      await axios.post(`/api/project/${projectId}/snapshot/${snapshotId}/restore`);
      setShowConfirm(null);
      onRestore();
    } catch (e: any) {
      alert(e.response?.data?.error || '恢复失败');
    }
    setRestoring(null);
  };

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontSize: 13, color: '#666', fontWeight: 500 }}>历史快照 ({snapshots.length})</span>
        <button
          onClick={load}
          style={{
            padding: '2px 8px', fontSize: 11, background: 'transparent', color: '#1a73e8',
            border: '1px solid #1a73e8', borderRadius: 4, cursor: 'pointer',
          }}
        >刷新</button>
      </div>

      {loading ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>加载中...</p>
      ) : snapshots.length === 0 ? (
        <p style={{ color: '#ccc', fontSize: 13, textAlign: 'center', padding: 20 }}>
          完成各阶段后会自动创建快照
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {snapshots.map(s => {
            const isConfirming = showConfirm === s.id;
            return (
              <div key={s.id} style={{
                padding: '8px 12px', background: 'white', borderRadius: 6,
                border: '1px solid #eee', fontSize: 13,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{
                      display: 'inline-block', padding: '1px 6px', fontSize: 11,
                      background: '#e8f0fe', color: '#1a73e8', borderRadius: 4, marginRight: 6,
                    }}>
                      {STAGE_LABELS[s.stage] || s.stage}
                    </span>
                    <span style={{ color: '#999', fontSize: 12 }}>
                      {new Date(s.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {!isConfirming ? (
                    <button
                      onClick={() => setShowConfirm(s.id)}
                      style={{
                        padding: '2px 8px', fontSize: 11, background: 'transparent',
                        color: '#e53935', border: '1px solid #e53935', borderRadius: 3, cursor: 'pointer',
                      }}
                    >恢复</button>
                  ) : (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        onClick={() => restore(s.id)}
                        disabled={restoring === s.id}
                        style={{
                          padding: '2px 8px', fontSize: 11, background: '#e53935', color: 'white',
                          border: 'none', borderRadius: 3, cursor: 'pointer',
                        }}
                      >{restoring === s.id ? '...' : '确认'}</button>
                      <button
                        onClick={() => setShowConfirm(null)}
                        style={{
                          padding: '2px 8px', fontSize: 11, background: '#eee', color: '#666',
                          border: 'none', borderRadius: 3, cursor: 'pointer',
                        }}
                      >取消</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
