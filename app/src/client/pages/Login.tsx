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
    <div className="flex items-center justify-center h-screen bg-gray-100">
      <div className="bg-white p-10 rounded-lg shadow-md w-[400px]">
        <h1 className="mb-6 text-center text-2xl font-bold text-gray-800">方案设计</h1>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block mb-1 text-sm text-gray-700">用户名</label>
            <input value={username} onChange={e => setUsername(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" placeholder="输入用户名" required />
          </div>
          <div className="mb-5">
            <label className="block mb-1 text-sm text-gray-700">密码</label>
            <input value={password} onChange={e => setPassword(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none box-border" type="password" placeholder="输入密码" required />
          </div>
          {error && <div className="text-red-500 text-sm mb-3">{error}</div>}
          <button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded text-sm font-medium cursor-pointer border-none hover:bg-blue-700">登录</button>
        </form>
      </div>
    </div>
  );
}
