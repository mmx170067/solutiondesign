import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useToast } from '../components/Toast.js';

function ProjectCard({ project, onDeleted, onNavigate }: { project: any; onDeleted: () => void; onNavigate: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [confirmTimer, setConfirmTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      const timer = setTimeout(() => setConfirming(false), 3000);
      setConfirmTimer(timer);
      return;
    }
    if (confirmTimer) clearTimeout(confirmTimer);
    try {
      await axios.delete(`/api/project/${project.id}`);
      onDeleted();
    } catch (e: any) {
      alert('删除失败: ' + (e.response?.data?.error || e.message));
    }
    setConfirming(false);
  };

  return (
    <div onClick={onNavigate}
      className="flex items-center justify-between px-4 py-4 border border-gray-200 rounded-lg cursor-pointer shadow-sm hover:shadow-md transition-shadow group"
    >
      <div>
        <div className="font-medium text-base text-gray-800">{project.name}</div>
        <div className="text-xs text-gray-400 mt-1">创建于 {new Date(project.createdAt).toLocaleDateString()}</div>
      </div>
      <button onClick={handleDelete}
        className={`shrink-0 border-none cursor-pointer text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
          confirming ? 'bg-red-500 text-white' : 'bg-transparent text-gray-400 hover:text-red-500'
        }`}
      >{confirming ? '确认删除' : '🗑'}</button>
    </div>
  );
}

interface Props { onLogout: () => void }

export default function DashboardPage({ onLogout }: Props) {
  const [projects, setProjects] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => { loadProjects(); }, []);

  const loadProjects = async () => {
    try {
      const res = await axios.get('/api/project');
      setProjects(res.data.projects || []);
    } catch (e: any) {
      toast('加载项目失败: ' + (e.response?.data?.error || e.message), 'error');
    }
  };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    try {
      const res = await axios.post('/api/project', { name, profile: {} });
      setName('');
      toast('项目已创建', 'success');
      navigate(`/project/${res.data.id}`);
    } catch (e: any) {
      setError(e.response?.data?.error || '创建失败');
    }
  };

  return (
    <div className="px-8 py-8 max-w-[1000px] mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800">方案设计</h1>
        <div className="flex gap-2">
          <button onClick={() => navigate('/settings')} className="px-4 py-1.5 bg-transparent text-gray-500 border border-gray-300 rounded text-sm cursor-pointer hover:bg-gray-50">设置</button>
          <button onClick={onLogout} className="px-4 py-1.5 bg-transparent text-gray-500 border border-gray-300 rounded text-sm cursor-pointer hover:bg-gray-50">退出登录</button>
        </div>
      </div>

      <form onSubmit={createProject} className="flex gap-3 mb-8">
        {error && <div className="text-red-500 text-sm mb-3 w-full">{error}</div>}
        <input value={name} onChange={e => setName(e.target.value)}
          className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm outline-none"
          placeholder="输入项目名称，按回车创建" required />
        <button type="submit" className="px-6 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium cursor-pointer border-none hover:bg-blue-700 whitespace-nowrap">+ 新建项目</button>
      </form>

      <h2 className="text-lg font-semibold mb-4 text-gray-500">我的项目</h2>
      {projects.length === 0 && <p className="text-gray-400 text-sm">暂无项目</p>}
      <div className="grid gap-3">
        {projects.map((p: any) => (
          <ProjectCard key={p.id} project={p} onDeleted={loadProjects} onNavigate={() => navigate(`/project/${p.id}`)} />
        ))}
      </div>
    </div>
  );
}
