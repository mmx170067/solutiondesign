import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { setToken } from '../App.js';

interface Props { onSetupComplete?: () => void }

export default function SetupPage({ onSetupComplete }: Props) {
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
      if (onSetupComplete) onSetupComplete();
      navigate('/');
    } catch (e: any) {
      setError(e.response?.data?.error || '创建失败');
    }
  };

  return (
    <div className="flex items-center justify-center h-screen bg-gray-100">
      <div className="bg-white p-10 rounded-lg shadow-md w-[400px]">
        <h1 className="mb-6 text-center text-2xl font-bold text-gray-800">方案设计</h1>
        <h2 className="mb-5 text-center text-base text-gray-500">首次使用，请创建管理员账号</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block mb-1 text-sm text-gray-700">用户名 *</label>
            <input value={username} onChange={e => setUsername(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" placeholder="输入用户名" required />
          </div>
          <div className="mb-4">
            <label className="block mb-1 text-sm text-gray-700">邮箱（选填）</label>
            <input value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" placeholder="email@example.com" type="email" />
          </div>
          <div className="mb-4">
            <label className="block mb-1 text-sm text-gray-700">密码 *</label>
            <input value={password} onChange={e => setPassword(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" type="password" placeholder="至少 6 个字符" required />
          </div>
          <div className="mb-5">
            <label className="block mb-1 text-sm text-gray-700">确认密码 *</label>
            <input value={confirm} onChange={e => setConfirm(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" type="password" placeholder="再次输入密码" required />
          </div>
          {error && <div className="text-red-500 text-sm mb-3">{error}</div>}
          <button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded text-sm font-medium cursor-pointer border-none hover:bg-blue-700">创建管理员</button>
        </form>
      </div>
    </div>
  );
}
