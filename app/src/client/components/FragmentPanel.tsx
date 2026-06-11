import { useState, useEffect } from 'react';
import axios from 'axios';

interface Fragment {
  id: string; label: string; content: string; category: string; language: string;
}

interface Props {
  onSelect: (content: string) => void;
}

const CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'background', label: '背景' },
  { key: 'analysis', label: '分析' },
  { key: 'design', label: '设计' },
  { key: 'technical', label: '技术' },
  { key: 'security', label: '安全' },
  { key: 'deployment', label: '部署' },
  { key: 'operation', label: '运维' },
  { key: 'quality', label: '质量' },
  { key: 'management', label: '管理' },
];

export default function FragmentPanel({ onSelect }: Props) {
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    // seed then load
    axios.post('/api/fragment/seed').catch(() => {});
    load();
  }, [category]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/fragment', { params: { category: category === 'all' ? undefined : category } });
      setFragments(res.data.fragments || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const filtered = search
    ? fragments.filter(f => f.label.includes(search) || f.content.includes(search))
    : fragments;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #eee', flexShrink: 0 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>写作片段</h3>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="搜索片段..."
          style={{
            width: '100%', padding: '6px 10px', border: '1px solid #ddd', borderRadius: 4, fontSize: 12,
            outline: 'none', marginBottom: 8, boxSizing: 'border-box',
          }}
        />
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {CATEGORIES.map(c => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              style={{
                padding: '2px 8px', fontSize: 11, border: '1px solid #ddd', borderRadius: 10,
                background: category === c.key ? '#1a73e8' : 'white',
                color: category === c.key ? 'white' : '#666', cursor: 'pointer',
              }}
            >{c.label}</button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {loading ? (
          <p style={{ color: '#ccc', textAlign: 'center', padding: 20, fontSize: 13 }}>加载中...</p>
        ) : filtered.length === 0 ? (
          <p style={{ color: '#ccc', textAlign: 'center', padding: 20, fontSize: 13 }}>没有匹配的片段</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(f => (
              <div
                key={f.id}
                onClick={() => onSelect(f.content)}
                style={{
                  padding: '10px 12px', background: 'white', borderRadius: 6,
                  border: '1px solid #eee', cursor: 'pointer', transition: 'box-shadow 0.15s',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#333' }}>{f.label}</span>
                  <span style={{ fontSize: 10, color: '#999', background: '#f5f5f5', padding: '1px 6px', borderRadius: 8 }}>
                    {f.category}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: '#666', lineHeight: 1.5 }}>{f.content.slice(0, 100)}...</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
