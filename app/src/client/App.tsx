import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/Login.js';
import SetupPage from './pages/Setup.js';
import DashboardPage from './pages/Dashboard.js';
import SettingsPage from './pages/Settings.js';
import EditorPage from './pages/Editor.js';
import NotFoundPage from './pages/NotFound.js';
import { useEffect, useState } from 'react';
import axios from 'axios';

axios.defaults.withCredentials = true;
const TOKEN_KEY = 'sd_access_token';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  delete axios.defaults.headers.common['Authorization'];
}

export { getToken, setToken, clearToken };

export default function App() {
  const [ready, setReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [connError, setConnError] = useState('');

  useEffect(() => {
    const check = async () => {
      try {
        const status = await axios.get('/api/auth/status');
        if (status.data.needsSetup) {
          setNeedsSetup(true);
          setReady(true);
          return;
        }
        const token = getToken();
        if (token) {
          setToken(token);
          try {
            const verify = await axios.post('/api/auth/verify');
            if (verify.data.valid) {
              setUser(verify.data.user);
            }
          } catch {
            clearToken();
          }
        }
      } catch (e: any) {
        if (e.code === 'ERR_NETWORK' || e.message?.includes('Network Error')) {
          setConnError('无法连接到服务器，请确认服务已启动');
        } else {
          setConnError('连接异常: ' + (e.response?.data?.error || e.message));
        }
      }
      setReady(true);
    };
    check();
  }, []);

  if (!ready) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <p style={{ color: '#999', fontSize: 16 }}>加载中...</p>
      </div>
    );
  }

  if (connError) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#fafafa' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, color: '#e53935', marginBottom: 12 }}>连接失败</h2>
          <p style={{ color: '#666', fontSize: 14, marginBottom: 20 }}>{connError}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '8px 24px', background: '#1a73e8', color: 'white', border: 'none',
              borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >重试</button>
        </div>
      </div>
    );
  }

  if (needsSetup) {
    return <Routes><Route path="*" element={<SetupPage />} /></Routes>;
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onLogin={(u: any) => setUser(u)} />} />
      <Route path="/" element={user ? <DashboardPage onLogout={() => { clearToken(); setUser(null); }} /> : <Navigate to="/login" />} />
      <Route path="/settings" element={user ? <SettingsPage /> : <Navigate to="/login" />} />
      <Route path="/project/:id" element={user ? <EditorPage /> : <Navigate to="/login" />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
