import { useState, useRef } from 'react';

interface GlobalElement {
  id: string;
  type: 'image' | 'text' | 'page_number' | 'icon' | 'divider' | 'background' | 'watermark' | 'image_description';
  content?: string;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top' | 'bottom';
  filePath?: string;
  imageFile?: string;
  imageBase64?: string;
  watermarkType?: 'text' | 'image';
  watermarkText?: string;
  style?: {
    fontSize?: number;
    color?: string;
    fontFamily?: string;
    opacity?: number;
    angle?: number;
    repeat?: boolean;
    scale?: 'cover' | 'contain' | 'repeat';
  };
}

interface GlobalSettings {
  projectId: string;
  activeMasterId: string | null;
  aspectRatio: string;
  globalElements: GlobalElement[];
  defaultBackground: any;
}

interface Props {
  projectId: string;
  settings: GlobalSettings;
  masters: any[];
  onSave: (settings: Partial<GlobalSettings>) => Promise<void>;
}

const POSITION_OPTIONS = [
  { value: 'top-left', label: '左上' },
  { value: 'top', label: '顶部居中' },
  { value: 'top-right', label: '右上' },
  { value: 'bottom-left', label: '左下' },
  { value: 'bottom', label: '底部居中' },
  { value: 'bottom-right', label: '右下' },
];

const ASPECT_OPTIONS = [
  { value: '16:9', label: '16:9 (1792×1024)' },
  { value: '4:3', label: '4:3 (1024×768)' },
  { value: '1:1', label: '1:1 (1024×1024)' },
];

const ELEMENT_TYPE_OPTIONS = [
  { value: 'image', label: '🖼 Logo/图片' },
  { value: 'text', label: '📝 文字' },
  { value: 'page_number', label: '🔢 页码' },
  { value: 'icon', label: '• 图标' },
  { value: 'divider', label: '— 分隔线' },
  { value: 'background', label: '🎨 背景' },
  { value: 'watermark', label: '💧 水印' },
  { value: 'image_description', label: '🖼📝 图片说明' },
];

const TYPE_ICONS: Record<string, string> = {
  image: '🖼', text: '📝', page_number: '🔢', icon: '•', divider: '—',
  background: '🎨', watermark: '💧', image_description: '🖼📝',
};

const TYPES_WITH_POSITION = new Set(['image', 'text', 'page_number', 'icon', 'divider', 'image_description']);
const TYPES_WITH_STYLE_FONT = new Set(['text', 'page_number', 'icon', 'image_description']);

const DEFAULT_STYLES: Record<string, Partial<GlobalElement['style']>> = {
  page_number: { fontSize: 10, color: '#999999', opacity: 0.8 },
  text: { fontSize: 10, color: '#999999', opacity: 0.8 },
  image: { opacity: 0.9 },
  watermark: { opacity: 0.3, angle: -30, color: '#999999', fontSize: 48 },
  background: { opacity: 1, scale: 'cover' },
  image_description: { fontSize: 12, color: '#333333', opacity: 1 },
};

let elemCounter = Date.now();
function newId() { return `ge_${++elemCounter}`; }

export default function GlobalSlideSettings({ projectId, settings, masters, onSave }: Props) {
  const [aspectRatio, setAspectRatio] = useState(settings.aspectRatio || '16:9');
  const [activeMasterId, setActiveMasterId] = useState<string | null>(settings.activeMasterId);
  const [elements, setElements] = useState<GlobalElement[]>(settings.globalElements || []);
  const [saving, setSaving] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetIdx, setUploadTargetIdx] = useState<number | null>(null);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        activeMasterId,
        aspectRatio,
        globalElements: elements,
      });
    } finally {
      setSaving(false);
    }
  };

  const addElement = (type: GlobalElement['type']) => {
    const newEl: GlobalElement = {
      id: newId(),
      type,
      position: TYPES_WITH_POSITION.has(type) ? 'bottom' : undefined,
      content: type === 'page_number' ? '' : '',
      style: { ...DEFAULT_STYLES[type] },
    };
    if (type === 'image') newEl.content = 'Logo';
    if (type === 'watermark') newEl.watermarkType = 'text';
    if (type === 'watermark' && newEl.watermarkType === 'text') newEl.watermarkText = '机密';
    setElements(prev => [...prev, newEl]);
    setEditingIdx(elements.length);
  };

  const updateElement = (idx: number, updates: Partial<GlobalElement>) => {
    setElements(prev => prev.map((el, i) => i === idx ? { ...el, ...updates } : el));
  };

  const deleteElement = (idx: number) => {
    setElements(prev => prev.filter((_, i) => i !== idx));
    if (editingIdx === idx) setEditingIdx(null);
  };

  const handleUpload = (idx: number) => {
    setUploadTargetIdx(idx);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadTargetIdx === null) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      updateElement(uploadTargetIdx, { imageFile: base64, imageBase64: base64, content: file.name });
      setUploadTargetIdx(null);
    };
    reader.readAsDataURL(file);
  };

  const renderImageUpload = (el: GlobalElement, idx: number, label: string) => (
    <div>
      <span className="text-2xs text-gray-400 block mb-0.5">{label}</span>
      {(el.imageBase64 || el.filePath) ? (
        <div className="relative inline-block">
          <img src={`data:image/png;base64,${el.imageBase64 || ''}`} alt="" className="h-12 rounded border border-gray-200" />
          <button onClick={() => handleUpload(idx)}
            className="ml-2 px-2 py-0.5 text-2xs bg-blue-50 text-blue-600 rounded border border-blue-200 cursor-pointer align-top"
          >替换</button>
        </div>
      ) : (
        <button onClick={() => handleUpload(idx)}
          className="px-3 py-2 text-2xs bg-gray-100 border border-dashed border-gray-300 rounded cursor-pointer hover:bg-gray-200 text-gray-500"
        >📷 上传图片</button>
      )}
    </div>
  );

  const renderElementEditor = (el: GlobalElement, idx: number) => (
    <div className="px-3 py-2 bg-gray-50 rounded border border-gray-200 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-2xs font-medium text-gray-500">元素 #{idx + 1}</span>
        <button onClick={() => deleteElement(idx)}
          className="px-2 py-0.5 text-2xs bg-red-50 text-red-500 rounded border border-red-200 cursor-pointer hover:bg-red-100"
        >删除</button>
      </div>

      {/* 类型 */}
      <div className="flex items-center gap-2">
        <span className="text-2xs text-gray-400 w-12">类型</span>
        <select value={el.type} onChange={e => updateElement(idx, { type: e.target.value as GlobalElement['type'] })}
          className="flex-1 px-2 py-1 text-2xs border border-gray-200 rounded outline-none bg-white"
        >
          {ELEMENT_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* 位置（仅支持位置的类型） */}
      {TYPES_WITH_POSITION.has(el.type) && (
        <div className="flex items-center gap-2">
          <span className="text-2xs text-gray-400 w-12">位置</span>
          <select value={el.position || 'bottom'} onChange={e => updateElement(idx, { position: e.target.value as GlobalElement['position'] })}
            className="flex-1 px-2 py-1 text-2xs border border-gray-200 rounded outline-none bg-white"
          >
            {POSITION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      )}

      {/* === 各类型专属编辑区 === */}

      {/* 图片 / Logo */}
      {el.type === 'image' && renderImageUpload(el, idx, 'Logo 图片')}

      {/* 文字 */}
      {el.type === 'text' && (
        <div>
          <span className="text-2xs text-gray-400 block mb-0.5">文字内容</span>
          <input value={el.content || ''} onChange={e => updateElement(idx, { content: e.target.value })}
            placeholder="输入页脚文字..."
            className="w-full px-2 py-1 text-2xs border border-gray-200 rounded outline-none"
          />
        </div>
      )}

      {/* 页码 */}
      {el.type === 'page_number' && (
        <p className="text-2xs text-gray-400 italic">页码自动根据幻灯片索引生成</p>
      )}

      {/* 图标 / 分隔线 */}
      {(el.type === 'icon' || el.type === 'divider') && (
        <div>
          <span className="text-2xs text-gray-400 block mb-0.5">内容</span>
          <input value={el.content || ''} onChange={e => updateElement(idx, { content: e.target.value })}
            placeholder={el.type === 'icon' ? '•' : ''}
            className="w-full px-2 py-1 text-2xs border border-gray-200 rounded outline-none"
          />
        </div>
      )}

      {/* 背景 */}
      {el.type === 'background' && (
        <>
          {renderImageUpload(el, idx, '背景图片')}
          <div className="flex items-center gap-2">
            <span className="text-2xs text-gray-400">适配</span>
            <select value={el.style?.scale || 'cover'} onChange={e => updateElement(idx, { style: { ...el.style, scale: e.target.value as 'cover' | 'contain' | 'repeat' } })}
              className="flex-1 px-2 py-1 text-2xs border border-gray-200 rounded outline-none bg-white"
            >
              <option value="cover">覆盖 (cover)</option>
              <option value="contain">包含 (contain)</option>
              <option value="repeat">平铺 (repeat)</option>
            </select>
          </div>
        </>
      )}

      {/* 水印 */}
      {el.type === 'watermark' && (
        <>
          <div className="flex items-center gap-2">
            <span className="text-2xs text-gray-400 w-12">类型</span>
            <select value={el.watermarkType || 'text'} onChange={e => updateElement(idx, { watermarkType: e.target.value as 'text' | 'image' })}
              className="flex-1 px-2 py-1 text-2xs border border-gray-200 rounded outline-none bg-white"
            >
              <option value="text">文字水印</option>
              <option value="image">图片水印</option>
            </select>
          </div>
          {el.watermarkType === 'text' ? (
            <div>
              <span className="text-2xs text-gray-400 block mb-0.5">水印文字</span>
              <input value={el.watermarkText || ''} onChange={e => updateElement(idx, { watermarkText: e.target.value })}
                placeholder="机密"
                className="w-full px-2 py-1 text-2xs border border-gray-200 rounded outline-none"
              />
            </div>
          ) : (
            renderImageUpload(el, idx, '水印图片')
          )}
        </>
      )}

      {/* 图片说明 */}
      {el.type === 'image_description' && (
        <>
          {renderImageUpload(el, idx, '图片')}
          <div>
            <span className="text-2xs text-gray-400 block mb-0.5">说明文字</span>
            <input value={el.content || ''} onChange={e => updateElement(idx, { content: e.target.value })}
              placeholder="图片说明文字..."
              className="w-full px-2 py-1 text-2xs border border-gray-200 rounded outline-none"
            />
          </div>
        </>
      )}

      {/* === 样式编辑 === */}
      <div className="pt-1 border-t border-gray-200">
        <p className="text-2xs text-gray-400 mb-1">样式</p>
        <div className="flex flex-wrap gap-2">
          {TYPES_WITH_STYLE_FONT.has(el.type) && (
            <div className="flex items-center gap-1">
              <span className="text-2xs text-gray-400">字号</span>
              <input type="number" value={el.style?.fontSize ?? 10}
                onChange={e => updateElement(idx, { style: { ...el.style, fontSize: parseInt(e.target.value) || 10 } })}
                className="w-12 px-1 py-0.5 text-2xs border border-gray-200 rounded outline-none"
              />
            </div>
          )}
          {el.type !== 'background' && (
            <div className="flex items-center gap-1">
              <span className="text-2xs text-gray-400">颜色</span>
              <input type="color" value={el.style?.color || '#999999'}
                onChange={e => updateElement(idx, { style: { ...el.style, color: e.target.value } })}
                className="w-6 h-6 p-0 border border-gray-200 rounded cursor-pointer"
              />
            </div>
          )}
          {el.type !== 'background' && (
            <div className="flex items-center gap-1">
              <span className="text-2xs text-gray-400">透明度</span>
              <input type="range" min={0} max={1} step={0.1} value={el.style?.opacity ?? 0.8}
                onChange={e => updateElement(idx, { style: { ...el.style, opacity: parseFloat(e.target.value) } })}
                className="w-16"
              />
            </div>
          )}
          {/* 水印专用：角度 */}
          {el.type === 'watermark' && (
            <div className="flex items-center gap-1">
              <span className="text-2xs text-gray-400">角度</span>
              <input type="number" value={el.style?.angle ?? -30}
                onChange={e => updateElement(idx, { style: { ...el.style, angle: parseInt(e.target.value) || 0 } })}
                className="w-14 px-1 py-0.5 text-2xs border border-gray-200 rounded outline-none"
                min={-180} max={180}
              />
            </div>
          )}
          {/* 水印专用：重复 */}
          {el.type === 'watermark' && el.watermarkType === 'image' && (
            <label className="flex items-center gap-1 text-2xs text-gray-500 cursor-pointer">
              <input type="checkbox" checked={!!el.style?.repeat}
                onChange={e => updateElement(idx, { style: { ...el.style, repeat: e.target.checked } })}
                className="w-3 h-3 accent-blue-600"
              />
              重复
            </label>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-200">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">全局设置</span>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3">
        {/* 比例 */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">幻灯片比例</label>
          <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value)}
            className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          >
            {ASPECT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* 活动母版 */}
        <div>
          <label className="text-xs text-gray-500 block mb-1">活动母版</label>
          <select value={activeMasterId || ''} onChange={e => setActiveMasterId(e.target.value || null)}
            className="w-full px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          >
            <option value="">无</option>
            {masters.map((m: any) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          {activeMasterId && (() => {
            const m = masters.find((x: any) => x.id === activeMasterId);
            return m?.referenceImage ? (
              <img src={`data:image/png;base64,${m.referenceImage}`} alt="母版缩略图"
                className="mt-1 w-full h-16 object-cover rounded border border-gray-200"
              />
            ) : null;
          })()}
        </div>

        {/* 全局通用元素 */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-gray-500">全局通用元素</label>
            <div className="relative">
              <button onClick={() => {
                const menu = document.getElementById('ge-add-menu');
                if (menu) menu.classList.toggle('hidden');
              }}
                className="px-2 py-0.5 text-2xs bg-blue-50 text-blue-600 rounded border border-blue-200 cursor-pointer"
              >+ 添加</button>
              <div id="ge-add-menu" className="hidden absolute right-0 top-full mt-1 bg-white rounded border border-gray-200 shadow-lg z-10 p-1 grid grid-cols-2 gap-0.5 w-44">
                {ELEMENT_TYPE_OPTIONS.map(opt => (
                  <button key={opt.value} onClick={() => { addElement(opt.value as GlobalElement['type']); document.getElementById('ge-add-menu')?.classList.add('hidden'); }}
                    className="px-2 py-1 text-2xs text-left hover:bg-blue-50 rounded border-none cursor-pointer text-gray-700"
                  >{opt.label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto">
            {elements.length === 0 && (
              <p className="text-2xs text-gray-300 text-center py-4">暂无全局元素，点击"添加"新增</p>
            )}
            {elements.map((el, idx) => (
              <div key={el.id}>
                {/* 元素行 */}
                <div
                  onClick={() => setEditingIdx(editingIdx === idx ? null : idx)}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-2xs ${
                    editingIdx === idx ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50 hover:bg-gray-100 border border-transparent'
                  }`}
                >
                  <span className="w-4 text-center">{TYPE_ICONS[el.type] || '?'}</span>
                  <span className="flex-1 truncate font-medium">{el.content || el.watermarkText || el.type}</span>
                  <span className="text-gray-400">{el.position ? (POSITION_OPTIONS.find(p => p.value === el.position)?.label || el.position) : ''}</span>
                </div>
                {/* 展开的编辑器 */}
                {editingIdx === idx && renderElementEditor(el, idx)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 保存按钮 */}
      <div className="px-3 py-2 border-t border-gray-200">
        <button onClick={handleSave} disabled={saving}
          className={`w-full py-2 text-xs rounded border-none cursor-pointer ${
            saving ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >{saving ? '保存中...' : '💾 保存设置'}</button>
      </div>

      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={handleFileChange} className="hidden" />
    </div>
  );
}
