import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#fafafa' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: 64, color: '#ddd', marginBottom: 8 }}>404</h1>
        <p style={{ color: '#999', fontSize: 16, marginBottom: 24 }}>页面未找到</p>
        <button
          onClick={() => navigate('/')}
          style={{
            padding: '8px 24px', background: '#1a73e8', color: 'white', border: 'none',
            borderRadius: 6, fontSize: 14, cursor: 'pointer',
          }}
        >返回首页</button>
      </div>
    </div>
  );
}
