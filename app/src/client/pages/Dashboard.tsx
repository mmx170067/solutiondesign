import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface Props { onLogout: () => void }

export default function DashboardPage({ onLogout }: Props) {
  const [projects, setProjects] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [solutionType, setSolutionType] = useState('architecture');
  const navigate = useNavigate();

  useEffect(() => { loadProjects(); }, []);

  const loadProjects = async () => {
    try {
      const res = await axios.get('/api/project');
      setProjects(res.data.projects || []);
    } catch (e) { console.error(e); }
  };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const res = await axios.post('/api/project', {
        name,
        profile: { solutionType, audience: 'technical', phase: 'proposal', focus: [], language: 'zh' },
      });
      navigate(`/project/${res.data.id}`);
    } catch (e: any) {
      alert(e.response?.data?.error || '创建失败');
    }
  };

  return (
    <div style={{ padding: 32, maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <h1 style={{ fontSize: 28 }}>SolutionDesign</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => navigate('/settings')} style={logoutStyle}>设置</button>
          <button onClick={onLogout} style={logoutStyle}>退出登录</button>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <button onClick={() => setShowNew(!showNew)} style={createBtnStyle}>
          + 新建项目
        </button>
      </div>

      {showNew && (
        <form onSubmit={createProject} style={{ background: '#f8f9fa', padding: 20, borderRadius: 8, marginBottom: 24 }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14 }}>项目名称</label>
            <input value={name} onChange={e => setName(e.target.value)} style={inputStyle} placeholder="输入项目名称" required />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14 }}>方案类型</label>
            <select value={solutionType} onChange={e => setSolutionType(e.target.value)} style={inputStyle}>
              <option value="architecture">架构方案</option>
              <option value="design">设计方案</option>
              <option value="network">网络方案</option>
              <option value="security">安全方案</option>
              <option value="presales">售前方案</option>
              <option value="postsales">售后方案</option>
            </select>
          </div>
          <button type="submit" style={submitStyle}>创建设计项目</button>
        </form>
      )}

      <h2 style={{ fontSize: 18, marginBottom: 16, color: '#555' }}>我的项目</h2>
      {projects.length === 0 && <p style={{ color: '#999' }}>暂无项目，点击上方新建</p>}
      <div style={{ display: 'grid', gap: 12 }}>
        {projects.map((p: any) => (
          <div key={p.id} onClick={() => navigate(`/project/${p.id}`)} style={cardStyle}>
            <div style={{ fontWeight: 500, fontSize: 16 }}>{p.name}</div>
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              创建: {new Date(p.createdAt).toLocaleDateString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: 4, fontSize: 14, boxSizing: 'border-box',
};

const createBtnStyle: React.CSSProperties = {
  padding: '10px 24px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: 6, fontSize: 15, cursor: 'pointer', fontWeight: 500,
};

const submitStyle: React.CSSProperties = {
  padding: '8px 20px', background: '#34a853', color: 'white', border: 'none', borderRadius: 4, fontSize: 14, cursor: 'pointer',
};

const logoutStyle: React.CSSProperties = {
  padding: '6px 16px', background: 'transparent', color: '#666', border: '1px solid #ddd', borderRadius: 4, fontSize: 14, cursor: 'pointer',
};

const cardStyle: React.CSSProperties = {
  padding: 16, border: '1px solid #eee', borderRadius: 8, cursor: 'pointer', transition: 'box-shadow 0.2s',
  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
};
