import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function SettingsPage() {
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKeyHint, setApiKeyHint] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [chatModel, setChatModel] = useState('');
  const [imageModel, setImageModel] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    axios.get('/api/settings').then(r => {
      setBaseUrl(r.data.openaiBaseUrl);
      setApiKeyHint(r.data.openaiApiKeyHint);
      setHasApiKey(r.data.hasApiKey);
      setChatModel(r.data.chatModel);
      setImageModel(r.data.imageModel);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg('');
    try {
      const body: any = {};
      if (baseUrl) body.openaiBaseUrl = baseUrl;
      if (apiKey) body.openaiApiKey = apiKey;
      if (chatModel) body.chatModel = chatModel;
      if (imageModel) body.imageModel = imageModel;
      await axios.put('/api/settings', body);
      setMsg('设置已保存');
      setApiKey('');
    } catch (e: any) {
      setMsg('保存失败: ' + (e.response?.data?.error || e.message));
    }
    setSaving(false);
  };

  return (
    <div style={{ maxWidth: 520, margin: '40px auto', padding: '0 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
        <button onClick={() => navigate('/')} style={{
          background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#666', padding: 4,
        }}>←</button>
        <h2 style={{ margin: 0, fontSize: 20 }}>LLM 设置</h2>
      </div>

      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>API Base URL</label>
        <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" style={inputStyle} />
      </div>

      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>API Key {hasApiKey && <span style={{ fontSize: 12, color: '#999' }}>({apiKeyHint})</span>}</label>
        <input value={apiKey} onChange={e => setApiKey(e.target.value)} type="password" placeholder={hasApiKey ? '输入新 Key 以替换' : '必填'} style={inputStyle} />
      </div>

      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>对话模型 (Chat Model)</label>
        <input value={chatModel} onChange={e => setChatModel(e.target.value)} placeholder="deepseek-chat" style={inputStyle} />
      </div>

      <div style={{ marginBottom: 24 }}>
        <label style={labelStyle}>图片模型 (Image Model)</label>
        <input value={imageModel} onChange={e => setImageModel(e.target.value)} placeholder="gpt-image-2" style={inputStyle} />
      </div>

      <button onClick={save} disabled={saving} style={{
        width: '100%', padding: '10px 0', background: '#1a73e8', color: 'white', border: 'none',
        borderRadius: 8, fontSize: 15, cursor: 'pointer', opacity: saving ? 0.6 : 1,
      }}>{saving ? '保存中...' : '保存'}</button>

      {msg && <p style={{ marginTop: 12, fontSize: 13, color: msg.includes('失败') ? '#e53935' : '#2e7d32', textAlign: 'center' }}>{msg}</p>}
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, color: '#555', marginBottom: 4, fontWeight: 500 };
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid #d0d0d0', borderRadius: 6,
  fontSize: 14, outline: 'none', boxSizing: 'border-box',
};
