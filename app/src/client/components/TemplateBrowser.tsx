import { useState, useEffect } from 'react';
import axios from 'axios';

interface DefaultMasterTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  params: {
    colorScheme: { background: string; textColor: string; headingColor: string; accentColor: string; secondaryColor: string };
    typography: { headingFont: string; bodyFont: string; headingSize: string; bodySize: string };
    layout: { alignment: string; margins: string; contentStyle: string };
    visualStyle: { style: string; cornerRadius: string; shadow: string };
  };
}

interface Props {
  projectId: string;
  onClose: () => void;
  onClone: (masterId: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  '商务': 'bg-blue-100 text-blue-700',
  '创意': 'bg-purple-100 text-purple-700',
  '专业': 'bg-green-100 text-green-700',
  '现代': 'bg-indigo-100 text-indigo-700',
};

const STYLE_LABELS: Record<string, string> = {
  flat: '扁平', gradient: '渐变', '3d': '3D', minimal: '极简',
  material: 'Material', clean: '干净', glass: '玻璃态',
};

const SHADOW_LABELS: Record<string, string> = {
  none: '无阴影', subtle: '微阴影', prominent: '强阴影',
};

export default function TemplateBrowser({ projectId, onClose, onClone }: Props) {
  const [templates, setTemplates] = useState<DefaultMasterTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloning, setCloning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get('/api/image/templates').then(r => {
      setTemplates(r.data.templates || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleUse = async () => {
    if (!selectedId) return;
    setCloning(true);
    setError('');
    try {
      const res = await axios.post(`/api/image/masters/${projectId}/clone`, { templateId: selectedId });
      onClone(res.data.id);
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.error || '克隆失败');
    }
    setCloning(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-[800px] max-w-[90vw] max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* 头部 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">从模板创建母版</h2>
            <p className="text-xs text-gray-400 mt-0.5">选择一套设计模板，克隆为项目母版后可按需编辑</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none border-none cursor-pointer bg-transparent">&times;</button>
        </div>

        {/* 模板网格 */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-gray-400 text-sm">加载模板中...</div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {templates.map(t => {
                const isSelected = selectedId === t.id;
                const cs = t.params.colorScheme;
                return (
                  <div key={t.id}
                    onClick={() => setSelectedId(t.id)}
                    className={`rounded-xl border-2 cursor-pointer transition-all overflow-hidden ${
                      isSelected ? 'border-blue-500 shadow-md' : 'border-gray-100 hover:border-gray-300'
                    }`}
                  >
                    {/* 配色预览条 */}
                    <div className="h-3 flex" style={{ backgroundColor: cs.background }}>
                    </div>
                    {/* 色块行 */}
                    <div className="px-4 pt-3 flex gap-1.5 items-center">
                      <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs.background }} />
                      <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs.textColor }} />
                      <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs.headingColor }} />
                      <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs.accentColor }} />
                      <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs.secondaryColor }} />
                      <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${CATEGORY_COLORS[t.category] || 'bg-gray-100 text-gray-600'}`}>
                        {t.category}
                      </span>
                    </div>
                    {/* 名称和描述 */}
                    <div className="px-4 py-3">
                      <div className="text-sm font-semibold text-gray-800">{t.name}</div>
                      <div className="text-xs text-gray-400 mt-0.5 line-clamp-2">{t.description}</div>
                    </div>
                    {/* 参数标签 */}
                    <div className="px-4 pb-3 flex flex-wrap gap-1.5">
                      <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                        {STYLE_LABELS[t.params.visualStyle.style] || t.params.visualStyle.style}
                      </span>
                      <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                        {t.params.typography.headingFont}
                      </span>
                      <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                        {t.params.layout.alignment === 'left' ? '左对齐' : t.params.layout.alignment === 'center' ? '居中' : '右对齐'}
                      </span>
                      <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                        {SHADOW_LABELS[t.params.visualStyle.shadow] || t.params.visualStyle.shadow}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 底部 */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 shrink-0">
          {error && <span className="text-xs text-red-500">{error}</span>}
          <div className="flex gap-2 ml-auto">
            <button onClick={onClose}
              className="px-4 py-2 text-xs border border-gray-300 rounded-lg cursor-pointer bg-white text-gray-600 hover:bg-gray-50"
            >取消</button>
            <button onClick={handleUse} disabled={!selectedId || cloning}
              className={`px-5 py-2 text-xs rounded-lg border-none cursor-pointer font-medium ${
                !selectedId || cloning
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >{cloning ? '创建中...' : '使用此模板'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
