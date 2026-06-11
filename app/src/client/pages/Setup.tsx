import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { setToken } from '../App.js';

export default function SetupPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('两次密码不一致');
    if (password.length < 6) return setError('密码至少 6 个字符');
    try {
      const res = await axios.post('/api/auth/setup', { username, email, password });
      setToken(res.data.accessToken);
      navigate('/');
    } catch (e: any) {
      setError(e.response?.data?.error || '创建失败');
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f5f5f5' }}>
      <div style={{ background: 'white', padding: 40, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', width: 400 }}>
        <h1 style={{ marginBottom: 24, textAlign: 'center', fontSize: 24 }}>SolutionDesign</h1>
        <h2 style={{ marginBottom: 20, textAlign: 'center', fontSize: 16, color: '#666' }}>首次使用，请创建管理员账号</h2>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>用户名 *</label>
            <input value={username} onChange={e => setUsername(e.target.value)} style={inputStyle} placeholder="输入用户名" required />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>邮箱（选填）</label>
            <input value={email} onChange={e => setEmail(e.target.value)} style={inputStyle} placeholder="email@example.com" type="email" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>密码 *</label>
            <input value={password} onChange={e => setPassword(e.target.value)} style={inputStyle} type="password" placeholder="至少 6 个字符" required />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>确认密码 *</label>
            <input value={confirm} onChange={e => setConfirm(e.target.value)} style={inputStyle} type="password" placeholder="再次输入密码" required />
          </div>
          {error && <div style={{ color: '#e53935', marginBottom: 12, fontSize: 14 }}>{error}</div>}
          <button type="submit" style={buttonStyle}>创建管理员</button>
        </form>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: 4, fontSize: 14, outline: 'none', boxSizing: 'border-box',
};

const buttonStyle: React.CSSProperties = {
  width: '100%', padding: '10px', background: '#1a73e8', color: 'white', border: 'none', borderRadius: 4, fontSize: 15, cursor: 'pointer', fontWeight: 500,
};
