import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="text-center">
        <h1 className="text-6xl text-gray-300 mb-2 font-bold">404</h1>
        <p className="text-gray-400 text-base mb-6">页面未找到</p>
        <button onClick={() => navigate('/')}
          className="px-6 py-2 bg-blue-600 text-white rounded text-sm cursor-pointer border-none hover:bg-blue-700"
        >返回首页</button>
      </div>
    </div>
  );
}
