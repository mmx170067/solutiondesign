import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/Login.js';
import SetupPage from './pages/Setup.js';
import DashboardPage from './pages/Dashboard.js';
import SettingsPage from './pages/Settings.js';
import DebugLogsPage from './pages/DebugLogs.js';
import EditorPage from './pages/Editor.js';
import SlideEditorPage from './pages/SlideEditor.js';
import NotFoundPage from './pages/NotFound.js';
import { ToastProvider } from './components/Toast.js';
import { useEffect, useState } from 'react';
import axios from 'axios';

axios.defaults.withCredentials = true;
const TOKEN_KEY = 'sd_access_token';

function getToken() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }

function setToken(token: string) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch {}
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch {}
  delete axios.defaults.headers.common['Authorization'];
}

export { getToken, setToken, clearToken };

export default function App() {
  const [ready, setReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [connError, setConnError] = useState('');

  const checkAuth = async () => {
    try {
      const status = await axios.get('/api/auth/status');
      if (status.data.needsSetup) { setNeedsSetup(true); setReady(true); return; }
      setNeedsSetup(false);
      const token = getToken();
      if (token) {
        setToken(token);
        try {
          const verify = await axios.post('/api/auth/verify');
          if (verify.data.valid) setUser(verify.data.user);
        } catch { clearToken(); }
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

  useEffect(() => { checkAuth(); }, []);

  if (!ready) {
    return <div className="flex items-center justify-center h-screen"><p className="text-gray-400 text-base">加载中...</p></div>;
  }

  if (connError) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <h2 className="text-xl text-red-500 mb-3 font-semibold">连接失败</h2>
          <p className="text-gray-500 text-sm mb-5">{connError}</p>
          <button onClick={() => window.location.reload()}
            className="px-6 py-2 bg-blue-600 text-white rounded text-sm cursor-pointer border-none hover:bg-blue-700"
          >重试</button>
        </div>
      </div>
    );
  }

  if (needsSetup) {
    return <Routes><Route path="*" element={<SetupPage onSetupComplete={checkAuth} />} /></Routes>;
  }

  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onLogin={(u: any) => setUser(u)} />} />
        <Route path="/" element={user ? <DashboardPage onLogout={() => { clearToken(); setUser(null); }} /> : <Navigate to="/login" />} />
        <Route path="/settings" element={user ? <SettingsPage /> : <Navigate to="/login" />} />
        <Route path="/debug" element={user ? <DebugLogsPage /> : <Navigate to="/login" />} />
        <Route path="/project/:id" element={user ? <EditorPage /> : <Navigate to="/login" />} />
        <Route path="/project/:id/slides" element={user ? <SlideEditorPage /> : <Navigate to="/login" />} />
        <Route path="/project/:id/slides/:documentId" element={user ? <SlideEditorPage /> : <Navigate to="/login" />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ToastProvider>
  );
}
