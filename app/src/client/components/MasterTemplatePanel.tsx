import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import TemplateBrowser from './TemplateBrowser.js';

interface Props {
  projectId: string;
  masters: any[];
  activeMasterId: string | null;
  onSelectMaster: (id: string | null) => void;
  onMastersChange: () => void;
  onSetAsActiveMaster?: (id: string) => void;
}

const FONT_OPTIONS = ['Noto Sans SC', 'Noto Serif SC', 'sans-serif', 'serif', 'system-ui', 'monospace'];
const ALIGN_OPTIONS = ['left', 'center', 'right'];
const MARGIN_OPTIONS = ['compact', 'moderate', 'generous', '32px', '40px', '48px', '56px', '64px'];
const CONTENT_STYLE_OPTIONS = ['clean', 'card-based', 'dense', 'standard'];
const VISUAL_STYLE_OPTIONS = ['flat', 'gradient', '3d', 'minimal', 'material', 'clean', 'glass'];
const SHADOW_OPTIONS = ['none', 'subtle', 'prominent'];
const CORNER_RADIUS_OPTIONS = ['0', '4px', '6px', '8px', '12px', '16px'];

export default function MasterTemplatePanel({ projectId, masters, activeMasterId, onSelectMaster, onMastersChange, onSetAsActiveMaster }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showTemplateBrowser, setShowTemplateBrowser] = useState(false);
  const pendingEditRef = useRef<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeResult, setAnalyzeResult] = useState<any>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [masterName, setMasterName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pendingEditRef.current && masters.length > 0) {
      const found = masters.find(m => m.id === pendingEditRef.current);
      if (found) {
        pendingEditRef.current = null;
        startEditing(found);
      }
    }
  }, [masters]);

  const startEditing = (master: any) => {
    setEditingId(master.id);
    setEditData({
      name: master.name,
      extractedParams: JSON.parse(JSON.stringify(master.extractedParams)),
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditData(null);
  };

  const saveEditing = async () => {
    if (!editingId || !editData) return;
    setSaving(true);
    try {
      await axios.put(`/api/image/masters/${editingId}`, {
        name: editData.name,
        extractedParams: editData.extractedParams,
      });
      cancelEditing();
      onMastersChange();
    } catch (e: any) {
      alert('保存失败: ' + (e.response?.data?.error || e.message));
    }
    setSaving(false);
  };

  const handleDeleteMaster = async (id: string) => {
    if (!confirm('确定删除此母版？')) return;
    try {
      await axios.delete(`/api/image/masters/${id}`);
      onMastersChange();
    } catch {}
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = (reader.result as string).split(',')[1];
      setReferenceImage(base64);
      setAnalyzing(true);
      try {
        const res = await axios.post('/api/image/analyze', { imageBase64: base64 });
        setAnalyzeResult(res.data.params);
        setMasterName(file.name.replace(/\.[^/.]+$/, ''));
      } catch (err: any) {
        alert('分析失败: ' + (err.response?.data?.error || err.message));
      }
      setAnalyzing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAnalyzedMaster = async () => {
    if (!analyzeResult) return;
    try {
      await axios.post(`/api/image/masters/${projectId}`, {
        name: masterName || '默认母版',
        referenceImage: referenceImage,
        extractedParams: analyzeResult,
      });
      setAnalyzeResult(null);
      setReferenceImage(null);
      setMasterName('');
      onMastersChange();
      alert('母版已保存');
    } catch (err: any) {
      alert('保存失败: ' + (err.response?.data?.error || err.message));
    }
  };

  const updateColor = (key: string, value: string) => {
    if (!editData) return;
    setEditData({ ...editData, extractedParams: { ...editData.extractedParams, colorScheme: { ...editData.extractedParams.colorScheme, [key]: value } } });
  };
  const updateTypography = (key: string, value: string) => {
    if (!editData) return;
    setEditData({ ...editData, extractedParams: { ...editData.extractedParams, typography: { ...editData.extractedParams.typography, [key]: value } } });
  };
  const updateLayout = (key: string, value: string) => {
    if (!editData) return;
    setEditData({ ...editData, extractedParams: { ...editData.extractedParams, layout: { ...editData.extractedParams.layout, [key]: value } } });
  };
  const updateVisual = (key: string, value: string) => {
    if (!editData) return;
    setEditData({ ...editData, extractedParams: { ...editData.extractedParams, visualStyle: { ...editData.extractedParams.visualStyle, [key]: value } } });
  };

  const renderEditCard = (master: any) => {
    if (!editData) return null;
    const p = editData.extractedParams;
    if (!p?.colorScheme) return null;

    return (
      <div className="border border-blue-200 rounded-lg bg-blue-50/30 p-3 space-y-3">
        {/* 名称 */}
        <div>
          <label className="text-2xs text-gray-500 block mb-0.5">母版名称</label>
          <input value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })}
            className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          />
        </div>

        {/* 配色 */}
        <div>
          <label className="text-2xs text-gray-500 block mb-1">配色方案</label>
          <div className="grid grid-cols-5 gap-1">
            {[
              { key: 'background', label: '背景' },
              { key: 'textColor', label: '文字' },
              { key: 'headingColor', label: '标题' },
              { key: 'accentColor', label: '强调' },
              { key: 'secondaryColor', label: '次要' },
            ].map(c => (
              <div key={c.key} className="flex flex-col items-center gap-0.5">
                <input type="color" value={p.colorScheme[c.key]} onChange={e => updateColor(c.key, e.target.value)}
                  className="w-8 h-8 rounded border border-gray-200 cursor-pointer p-0"
                />
                <span className="text-2xs text-gray-400">{c.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 字体 */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">标题字体</label>
            <select value={p.typography?.headingFont || ''} onChange={e => updateTypography('headingFont', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {FONT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">正文字体</label>
            <select value={p.typography?.bodyFont || ''} onChange={e => updateTypography('bodyFont', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {FONT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">标题字号</label>
            <input value={p.typography?.headingSize || ''} onChange={e => updateTypography('headingSize', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            />
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">正文字号</label>
            <input value={p.typography?.bodySize || ''} onChange={e => updateTypography('bodySize', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            />
          </div>
        </div>

        {/* 布局 */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">对齐</label>
            <select value={p.layout?.alignment || ''} onChange={e => updateLayout('alignment', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {ALIGN_OPTIONS.map(a => <option key={a} value={a}>{a === 'left' ? '左对齐' : a === 'center' ? '居中' : '右对齐'}</option>)}
            </select>
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">边距</label>
            <select value={p.layout?.margins || ''} onChange={e => updateLayout('margins', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {MARGIN_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">内容风格</label>
            <select value={p.layout?.contentStyle || ''} onChange={e => updateLayout('contentStyle', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {CONTENT_STYLE_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {/* 视觉风格 */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">风格</label>
            <select value={p.visualStyle?.style || ''} onChange={e => updateVisual('style', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {VISUAL_STYLE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">圆角</label>
            <select value={p.visualStyle?.cornerRadius || ''} onChange={e => updateVisual('cornerRadius', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {CORNER_RADIUS_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="text-2xs text-gray-500 block mb-0.5">阴影</label>
            <select value={p.visualStyle?.shadow || ''} onChange={e => updateVisual('shadow', e.target.value)}
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
            >
              {SHADOW_OPTIONS.map(s => <option key={s} value={s}>{s === 'none' ? '无' : s === 'subtle' ? '微阴影' : '强阴影'}</option>)}
            </select>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex gap-2 pt-1">
          <button onClick={saveEditing} disabled={saving}
            className="px-3 py-1 text-xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
          >{saving ? '保存中...' : '💾 保存'}</button>
          <button onClick={cancelEditing}
            className="px-3 py-1 text-xs border border-gray-300 rounded cursor-pointer bg-white text-gray-500 hover:bg-gray-50"
          >取消</button>
        </div>
      </div>
    );
  };

  const cs = (master: any) => master.extractedParams?.colorScheme || {};
  const typ = (master: any) => master.extractedParams?.typography || {};
  const lay = (master: any) => master.extractedParams?.layout || {};
  const vis = (master: any) => master.extractedParams?.visualStyle || {};

  return (
    <div className="flex flex-col h-full">
      {/* 头部 */}
      <div className="px-3 py-2 border-b border-gray-200 flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">母版管理</span>
        <button onClick={() => setShowTemplateBrowser(true)}
          className="px-2.5 py-1 text-2xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700"
        >从模板创建</button>
      </div>

      {/* 母版列表 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {masters.length === 0 && (
          <div className="text-center py-8 text-gray-300 text-xs">
            暂无母版
          </div>
        )}

        {masters.map(master => (
          <div key={master.id} className={`rounded-lg border overflow-hidden ${
            activeMasterId === master.id ? 'border-blue-300 bg-blue-50/30' : 'border-gray-200 bg-white'
          }`}>
            {/* 查看模式 */}
            {editingId !== master.id ? (
              <div className="p-3 space-y-2">
                {/* 标题行 */}
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-800 truncate flex-1">{master.name}</span>
                  {master.isDefault ? (
                    <span className="text-2xs px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded">默认</span>
                  ) : (
                    <button onClick={() => startEditing(master)}
                      className="text-2xs text-blue-500 hover:text-blue-700 bg-none border-none cursor-pointer"
                    >编辑</button>
                  )}
                  {!master.isDefault && (
                    <button onClick={() => handleDeleteMaster(master.id)}
                      className="text-2xs text-gray-300 hover:text-red-500 bg-none border-none cursor-pointer"
                    >✕</button>
                  )}
                </div>

                {/* 配色色块 */}
                {cs(master).background && (
                  <div className="flex gap-1 items-center">
                    <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs(master).background }} />
                    <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs(master).textColor }} />
                    <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs(master).headingColor }} />
                    <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs(master).accentColor }} />
                    <span className="w-5 h-5 rounded-full border border-gray-200 shrink-0" style={{ backgroundColor: cs(master).secondaryColor }} />
                  </div>
                )}

                {/* 参数摘要 */}
                <div className="flex flex-wrap gap-1">
                  {typ(master).headingFont && (
                    <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">{typ(master).headingFont} / {typ(master).bodyFont}</span>
                  )}
                  {vis(master).style && (
                    <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">{vis(master).style}{vis(master).cornerRadius !== '0' ? ` R${vis(master).cornerRadius}` : ''}{vis(master).shadow !== 'none' ? ` ${vis(master).shadow}` : ''}</span>
                  )}
                  {lay(master).alignment && (
                    <span className="text-2xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">{lay(master).alignment === 'left' ? '左对齐' : lay(master).alignment === 'center' ? '居中' : '右对齐'} {lay(master).margins}</span>
                  )}
                </div>

                {/* 设为当前 */}
                <div className="flex gap-1 pt-1">
                  {activeMasterId !== master.id && onSetAsActiveMaster && (
                    <button onClick={() => onSetAsActiveMaster(master.id)}
                      className="px-2.5 py-1 text-2xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700"
                    >设为当前母版</button>
                  )}
                  {activeMasterId === master.id && (
                    <span className="text-2xs text-blue-600 font-medium">✓ 当前母版</span>
                  )}
                </div>
              </div>
            ) : (
              /* 编辑模式 */
              renderEditCard(master)
            )}
          </div>
        ))}

        {/* 上传分析 */}
        <div className="rounded-lg border border-dashed border-gray-300 p-3 mt-4">
          <div className="text-2xs text-gray-400 mb-2">或上传幻灯片截图自动提取视觉参数</div>
          {referenceImage ? (
            <div className="relative mb-2">
              <img src={`data:image/png;base64,${referenceImage}`} alt="参考图" className="w-full h-20 object-cover rounded border border-gray-200" />
              <button onClick={() => { setReferenceImage(null); setAnalyzeResult(null); }}
                className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white rounded-full text-2xs border-none cursor-pointer flex items-center justify-center"
              >✕</button>
            </div>
          ) : (
            <button onClick={() => fileInputRef.current?.click()}
              className="w-full py-2 text-2xs bg-gray-50 border border-dashed border-gray-300 rounded cursor-pointer hover:bg-gray-100 text-gray-400"
            >📷 上传母版图片</button>
          )}
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" onChange={handleFileChange} className="hidden" />
          {analyzing && <p className="text-2xs text-gray-400 mt-1">正在分析视觉参数...</p>}
          {analyzeResult && (
            <div className="mt-2 space-y-1">
              <div className="bg-gray-50 rounded p-2 text-2xs text-gray-600 space-y-0.5">
                {analyzeResult.colorScheme && (
                  <p>🎨 配色: bg={analyzeResult.colorScheme.background}, 文字={analyzeResult.colorScheme.textColor}, 强调={analyzeResult.colorScheme.accentColor}</p>
                )}
                {analyzeResult.typography && (
                  <p>🔤 字体: {analyzeResult.typography.headingFont} / {analyzeResult.typography.bodyFont}</p>
                )}
                {analyzeResult.visualStyle && (
                  <p>📐 风格: {analyzeResult.visualStyle.style}, 圆角={analyzeResult.visualStyle.cornerRadius}</p>
                )}
                {analyzeResult.layout && (
                  <p>📏 布局: {analyzeResult.layout.alignment}, {analyzeResult.layout.margins}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input value={masterName} onChange={e => setMasterName(e.target.value)}
                  placeholder="母版名称"
                  className="flex-1 px-2 py-1 text-2xs border border-gray-200 rounded outline-none"
                />
                <button onClick={handleSaveAnalyzedMaster}
                  className="px-2 py-1 text-2xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700"
                >保存母版</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Template Browser Modal */}
      {showTemplateBrowser && (
        <TemplateBrowser
          projectId={projectId}
          onClose={() => setShowTemplateBrowser(false)}
          onClone={(masterId) => { pendingEditRef.current = masterId; onMastersChange(); }}
        />
      )}
    </div>
  );
}
