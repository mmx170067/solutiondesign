import { useState } from 'react';
import axios from 'axios';
import { setToken } from '../App.js';

interface Props { onLogin: (user: any) => void }

export default function LoginPage({ onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await axios.post('/api/auth/login', { username, password });
      setToken(res.data.accessToken);
      onLogin(res.data.user);
    } catch (e: any) {
      setError(e.response?.data?.error || '登录失败');
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f5f5f5' }}>
      <div style={{ background: 'white', padding: 40, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', width: 400 }}>
        <h1 style={{ marginBottom: 24, textAlign: 'center', fontSize: 24 }}>SolutionDesign</h1>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>用户名</label>
            <input value={username} onChange={e => setUsername(e.target.value)} style={inputStyle} placeholder="输入用户名" required />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: '#333' }}>密码</label>
            <input value={password} onChange={e => setPassword(e.target.value)} style={inputStyle} type="password" placeholder="输入密码" required />
          </div>
          {error && <div style={{ color: '#e53935', marginBottom: 12, fontSize: 14 }}>{error}</div>}
          <button type="submit" style={buttonStyle}>登录</button>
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
