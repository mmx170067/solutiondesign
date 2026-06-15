import { useState, useCallback, useEffect, useRef } from 'react';
import ElementEditor from './ElementEditor.js';

function downloadBase64Image(base64: string, filename: string) {
  const link = document.createElement('a');
  link.href = `data:image/png;base64,${base64}`;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface GlobalElement {
  id: string;
  type: string;
  content?: string;
  position?: string;
  filePath?: string;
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
  slide: any;
  slideIndex: number;
  updateSlide: (updates: Partial<any>) => void;
  updateElement: (elIdx: number, updates: Partial<any>) => void;
  addElement: (type: string) => void;
  deleteElement: (elIdx: number) => void;
  generatedImage: any;
  elementImages: any[];
  globalSettings?: GlobalSettings;
  masters?: any[];
  onUpdateOverride?: (overrides: Partial<{ overrideAspectRatio: string | undefined; hideGlobalElements: boolean }>) => void;
  onGenerateElementImage?: (slideIndex: number, elementIndex: number) => void;
  generatingElIdx?: number | null;
}

const LAYOUT_OPTIONS = [
  { value: 'title_only', label: '标题页' },
  { value: 'title_content', label: '图文' },
  { value: 'two_column', label: '双栏' },
  { value: 'comparison', label: '对比' },
  { value: 'data_chart', label: '数据图' },
  { value: 'quote', label: '引用' },
  { value: 'timeline', label: '时间线' },
  { value: 'section_header', label: '章节分隔' },
];

const ELEMENT_TYPE_OPTIONS = [
  { value: 'title', label: '标题' },
  { value: 'subtitle', label: '副标题' },
  { value: 'text', label: '文本' },
  { value: 'bullet_list', label: '列表' },
  { value: 'table', label: '表格' },
  { value: 'image', label: '图片' },
  { value: 'chart', label: '图表' },
  { value: 'icon', label: '图标' },
  { value: 'callout', label: '标注' },
  { value: 'divider', label: '分隔线' },
];

const POSITION_ORDER: Record<string, number> = {
  'top-left': 0, 'top': 1, 'top-right': 2,
  'bottom-left': 10, 'bottom': 11, 'bottom-right': 12,
};

const POSITIONED_TYPES = new Set(['image', 'text', 'page_number', 'icon', 'divider', 'image_description']);

export default function SlideCanvas({ slide, slideIndex, updateSlide, updateElement, addElement, deleteElement, generatedImage, elementImages, globalSettings, masters, onUpdateOverride, onGenerateElementImage, generatingElIdx }: Props) {
  const [editingEl, setEditingEl] = useState<number | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showOverrides, setShowOverrides] = useState(false);
  const [showImageMgmt, setShowImageMgmt] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [promptDraft, setPromptDraft] = useState(slide.imageGenerationPrompt || '');
  const promptRef = useRef(slide.imageGenerationPrompt || '');

  useEffect(() => {
    const val = slide.imageGenerationPrompt || '';
    if (val !== promptRef.current && document.activeElement?.tagName !== 'TEXTAREA') {
      setPromptDraft(val);
      promptRef.current = val;
    }
  }, [slide.imageGenerationPrompt]);

  const globalElements = globalSettings?.globalElements || [];
  const backgroundElements = globalElements.filter(e => e.type === 'background' && !slide.hideGlobalElements);
  const watermarkElements = globalElements.filter(e => e.type === 'watermark' && !slide.hideGlobalElements);
  const topElements = globalElements
    .filter(e => POSITIONED_TYPES.has(e.type) && ['top-left', 'top', 'top-right'].includes(e.position || '') && !slide.hideGlobalElements)
    .sort((a, b) => (POSITION_ORDER[a.position || 'bottom'] ?? 99) - (POSITION_ORDER[b.position || 'bottom'] ?? 99));
  const bottomElements = globalElements
    .filter(e => POSITIONED_TYPES.has(e.type) && ['bottom-left', 'bottom', 'bottom-right'].includes(e.position || '') && !slide.hideGlobalElements)
    .sort((a, b) => (POSITION_ORDER[a.position || 'bottom'] ?? 99) - (POSITION_ORDER[b.position || 'bottom'] ?? 99));

  const bgEl = backgroundElements[0];
  const cardBgStyle: React.CSSProperties = {};
  if (bgEl?.imageBase64) {
    cardBgStyle.backgroundImage = `url(data:image/png;base64,${bgEl.imageBase64})`;
    cardBgStyle.backgroundSize = bgEl.style?.scale === 'contain' ? 'contain' : bgEl.style?.scale === 'repeat' ? 'auto' : 'cover';
    cardBgStyle.backgroundRepeat = bgEl.style?.scale === 'repeat' ? 'repeat' : 'no-repeat';
    cardBgStyle.backgroundPosition = 'center';
  }
  if (bgEl?.style?.color) {
    cardBgStyle.backgroundColor = bgEl.style.color;
  } else {
    // 无全局背景时，使用母版默认背景色
    const activeMaster = (masters || []).find((m: any) => m.id === globalSettings?.activeMasterId);
    const masterBg = activeMaster?.extractedParams?.colorScheme?.background;
    if (masterBg && !cardBgStyle.backgroundColor) {
      cardBgStyle.backgroundColor = masterBg;
    }
  }

  const renderGlobalElement = (el: GlobalElement) => {
    const style: React.CSSProperties = {
      fontSize: el.style?.fontSize,
      color: el.style?.color,
      fontFamily: el.style?.fontFamily,
      opacity: el.style?.opacity ?? 0.8,
    };
    if (el.type === 'image' && (el.imageBase64 || el.filePath)) {
      return <img src={`data:image/png;base64,${el.imageBase64 || ''}`} alt="" style={{ height: el.style?.fontSize ? el.style.fontSize * 2 : 20, opacity: style.opacity }} />;
    }
    if (el.type === 'page_number') {
      return <span style={style}>{slideIndex + 1}</span>;
    }
    if (el.type === 'divider') {
      return <hr className="border-gray-300" />;
    }
    if (el.type === 'image_description') {
      return (
        <div className="flex items-center gap-2" style={style}>
          {el.imageBase64 && <img src={`data:image/png;base64,${el.imageBase64}`} alt="" className="h-8 rounded" />}
          <span>{el.content || ''}</span>
        </div>
      );
    }
    return <span style={style}>{el.content || ''}</span>;
  };

  const renderWatermark = (el: GlobalElement) => {
    const angle = el.style?.angle ?? -30;
    const opacity = el.style?.opacity ?? 0.3;
    if (el.watermarkType === 'image' && (el.imageBase64 || el.filePath)) {
      const repeatStyle = el.style?.repeat
        ? { backgroundImage: `url(data:image/png;base64,${el.imageBase64})`, backgroundRepeat: 'repeat', backgroundSize: '100px', opacity }
        : { display: 'flex', alignItems: 'center', justifyContent: 'center' };
      return (
        <div className="absolute inset-0 pointer-events-none" style={{
          ...repeatStyle,
          transform: el.style?.repeat ? undefined : `rotate(${angle}deg)`,
          opacity,
        }}>
          {!el.style?.repeat && (
            <div className="flex items-center justify-center w-full h-full">
              <img src={`data:image/png;base64,${el.imageBase64}`} alt="" className="max-w-[40%] max-h-[40%]" />
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center select-none" style={{
        transform: `rotate(${angle}deg)`,
        opacity,
      }}>
        <span style={{
          fontSize: el.style?.fontSize ?? 48,
          color: el.style?.color || '#999999',
          fontWeight: 'bold',
          whiteSpace: 'nowrap',
        }}>{el.watermarkText || '机密'}</span>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* 幻灯片属性栏 */}
      <div className="px-4 py-2 border-b border-gray-200 bg-gray-50 shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 w-8 shrink-0">标题</span>
          <input value={slide.title || ''} onChange={e => updateSlide({ title: e.target.value })}
            className="flex-1 px-2 py-1 text-sm border border-gray-200 rounded outline-none bg-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 w-8 shrink-0">副标题</span>
          <input value={slide.subtitle || ''} onChange={e => updateSlide({ subtitle: e.target.value })}
            className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 w-8 shrink-0">布局</span>
          <select value={slide.layout || 'title_content'} onChange={e => updateSlide({ layout: e.target.value })}
            className="px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          >
            {LAYOUT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="flex items-start gap-2">
          <span className="text-xs text-gray-400 w-8 shrink-0 mt-1">画面</span>
          <textarea value={promptDraft} onChange={e => { setPromptDraft(e.target.value); promptRef.current = e.target.value; }}
            onBlur={() => { if (promptRef.current !== (slide.imageGenerationPrompt || '')) updateSlide({ imageGenerationPrompt: promptRef.current }); }}
            placeholder="描述整张幻灯片画面..."
            rows={2}
            className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none resize-vertical min-h-[2em] bg-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 w-8 shrink-0">讲者备注</span>
          <input value={slide.speakerNotes || ''} onChange={e => updateSlide({ speakerNotes: e.target.value })}
            className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded outline-none bg-white"
          />
        </div>
      </div>

      {/* 预览区 */}
      <div className="flex-1 overflow-auto p-4 bg-gray-100">
        <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden relative" style={cardBgStyle}>
          {/* 水印层（最上层） */}
          {watermarkElements.map(el => (
            <div key={el.id}>{renderWatermark(el)}</div>
          ))}

          {/* 生图预览 */}
          {generatedImage && (
            <div className="border-b border-gray-200 relative z-10 group cursor-pointer"
              onClick={() => setLightboxImage(generatedImage.imageBase64)}
            >
              <img src={`data:image/png;base64,${generatedImage.imageBase64}`} alt="生成图片" className="w-full" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 text-white text-xs bg-black/40 px-2 py-1 rounded transition-opacity">点击放大</span>
              </div>
            </div>
          )}

          {/* 全局元素 - 顶部 */}
          {!slide.hideGlobalElements && topElements.length > 0 && (
            <div className="flex items-center gap-3 px-3 py-1 bg-gray-50/80 border-b border-gray-100 select-none relative z-10">
              {topElements.map(el => (
                <div key={el.id} className="flex items-center gap-1 text-2xs text-gray-400 opacity-80 pointer-events-none">
                  🔒 {renderGlobalElement(el)}
                </div>
              ))}
            </div>
          )}

          {/* 幻灯片内容预览 */}
          <div className="p-6 space-y-3 relative z-10">
            {slide.title && <h2 className="text-xl font-bold text-gray-900">{slide.title}</h2>}
            {slide.subtitle && <p className="text-sm text-gray-500">{slide.subtitle}</p>}

            {(slide.elements || []).length === 0 && (
              <p className="text-gray-300 text-sm text-center py-8">暂无元素，点击下方添加</p>
            )}

            {(slide.elements || []).map((el: any, i: number) => (
              <div
                key={i}
                onClick={() => setEditingEl(editingEl === i ? null : i)}
                className={`relative p-2 rounded border cursor-pointer transition-colors ${
                  editingEl === i ? 'border-blue-400 bg-blue-50' : 'border-transparent hover:border-gray-200 hover:bg-gray-50'
                }`}
              >
                {/* 元素内容 */}
                {el.type === 'title' && <h3 className="text-lg font-semibold">{el.content}</h3>}
                {el.type === 'subtitle' && <h4 className="text-base text-gray-600">{el.content}</h4>}
                {el.type === 'text' && <p className="text-sm text-gray-700">{el.content}</p>}
                {el.type === 'bullet_list' && (
                  <ul className="list-disc ml-4 text-sm text-gray-700 space-y-0.5">
                    {(el.items || []).map((item: string, j: number) => <li key={j}>{item}</li>)}
                  </ul>
                )}
                {el.type === 'image' && (
                  <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                    {el.imageBase64 ? (
                      <img src={`data:image/png;base64,${el.imageBase64}`} alt="" className="max-h-32 rounded" />
                    ) : elementImages[i] ? (
                      <img src={`data:image/png;base64,${elementImages[i].imageBase64}`} alt="" className="max-h-32 rounded" />
                    ) : (
                      <span className="text-sm text-gray-400 italic">{el.imagePrompt || '图片占位'}</span>
                    )}
                    {el.aspectRatio && <span className="text-2xs text-gray-400">({el.aspectRatio})</span>}
                    {onGenerateElementImage && el.imagePrompt && (
                      <button onClick={e => { e.stopPropagation(); onGenerateElementImage(slideIndex, i); }}
                        disabled={generatingElIdx === i}
                        className={`ml-auto shrink-0 px-2 py-1 text-2xs rounded border-none cursor-pointer ${
                          generatingElIdx === i ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200'
                        }`}
                      >{generatingElIdx === i ? '生成中...' : '🎨 生成'}</button>
                    )}
                  </div>
                )}
                {el.type === 'table' && (
                  <div className="border border-gray-200 rounded overflow-hidden text-xs">
                    {el.headers && (
                      <div className="flex bg-gray-50 border-b border-gray-200">
                        {el.headers.map((h: string, j: number) => (
                          <span key={j} className="flex-1 px-2 py-1 font-semibold text-gray-600">{h}</span>
                        ))}
                      </div>
                    )}
                    {(el.rows || []).map((row: string[], j: number) => (
                      <div key={j} className={`flex ${j % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        {row.map((c: string, k: number) => (
                          <span key={k} className="flex-1 px-2 py-1 text-gray-700">{c}</span>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {el.type === 'chart' && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 rounded border border-dashed border-blue-200">
                    <span className="text-sm text-blue-600">{el.chartType?.toUpperCase() || '图表'}</span>
                    <span className="text-xs text-blue-400">{el.content || ''}</span>
                  </div>
                )}
                {el.type === 'divider' && <hr className="border-gray-200" />}
                {el.type === 'callout' && (
                  <div className="px-3 py-2 bg-yellow-50 border-l-4 border-yellow-400 rounded text-sm text-yellow-800">
                    {el.content}
                  </div>
                )}
                {el.type === 'icon' && <span className="text-2xl">{el.content || '•'}</span>}

                {/* 元素标签 */}
                <span className="absolute top-0 right-0 px-1 py-0.5 text-2xs bg-gray-100 text-gray-400 rounded-bl">{el.type}</span>
                {el.imagePrompt && (
                  <p className="text-2xs text-indigo-400 mt-1">🖼 {el.imagePrompt.substring(0, 50)}</p>
                )}

                {/* 展开的元素编辑器 */}
                {editingEl === i && (
                  <div className="mt-2 pt-2 border-t border-gray-200">
                    <ElementEditor
                      element={el}
                      index={i}
                      onChange={(updates) => updateElement(i, updates)}
                      onDelete={() => { deleteElement(i); setEditingEl(null); }}
                      onGenerateElementImage={onGenerateElementImage ? (idx) => onGenerateElementImage(slideIndex, idx) : undefined}
                      generating={generatingElIdx === i}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 全局元素 - 底部 */}
      {!slide.hideGlobalElements && bottomElements.length > 0 && (
        <div className="flex items-center justify-center gap-4 px-3 py-1 bg-gray-50/80 border-t border-gray-100 select-none relative z-10">
          {bottomElements.map(el => (
            <div key={el.id} className="flex items-center gap-1 text-2xs text-gray-400 opacity-80 pointer-events-none">
              🔒 {renderGlobalElement(el)}
            </div>
          ))}
        </div>
      )}

      {/* 图片管理 */}
      {(slide.elements || []).filter((el: any) => el.type === 'image').length > 0 && (
        <div className="border-t border-gray-200 bg-gray-50 shrink-0">
          <button onClick={() => setShowImageMgmt(!showImageMgmt)}
            className="w-full px-4 py-1.5 text-2xs text-left text-gray-500 cursor-pointer border-none bg-transparent hover:bg-gray-100"
          >{showImageMgmt ? '▼' : '▶'} 图片管理（{(slide.elements || []).filter((el: any) => el.type === 'image').length} 个）</button>
          {showImageMgmt && (
            <div className="px-4 py-2 space-y-2 max-h-48 overflow-y-auto">
              {(slide.elements || []).map((el: any, i: number) => {
                if (el.type !== 'image') return null;
                return (
                  <div key={i} className="flex items-start gap-3 p-2 bg-white rounded border border-gray-200">
                    <div className="flex-1 min-w-0">
                      <p className="text-2xs text-gray-500 truncate mb-1">{el.imagePrompt || '无提示词'}</p>
                      <div className="flex items-center gap-1">
                        {onGenerateElementImage && el.imagePrompt && (
                          <button onClick={() => onGenerateElementImage(slideIndex, i)}
                            disabled={generatingElIdx === i}
                            className={`px-2 py-0.5 text-2xs rounded border-none cursor-pointer ${
                              generatingElIdx === i ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200'
                            }`}
                          >{generatingElIdx === i ? '生成中...' : '🎨 生成'}</button>
                        )}
                        {el.imageBase64 && (
                          <button onClick={() => updateElement(i, { imageBase64: undefined })}
                            className="px-2 py-0.5 text-2xs bg-red-50 text-red-400 rounded border border-red-200 cursor-pointer hover:bg-red-100"
                          >删除图片</button>
                        )}
                      </div>
                    </div>
                    {el.imageBase64 && (
                      <img src={`data:image/png;base64,${el.imageBase64}`} alt="" className="w-16 h-12 object-cover rounded border border-gray-200 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 覆盖全局参数 */}
      <div className="border-t border-gray-200 bg-gray-50 shrink-0">
        <button onClick={() => setShowOverrides(!showOverrides)}
          className="w-full px-4 py-1.5 text-2xs text-left text-gray-500 cursor-pointer border-none bg-transparent hover:bg-gray-100"
        >{showOverrides ? '▼' : '▶'} 覆盖全局参数</button>
        {showOverrides && (
          <div className="px-4 py-2 space-y-2">
            <label className="flex items-center gap-2 text-2xs text-gray-500 cursor-pointer">
              <input type="checkbox" checked={!!slide.hideGlobalElements}
                onChange={e => onUpdateOverride?.({ hideGlobalElements: e.target.checked })}
                className="w-3 h-3 accent-blue-600 cursor-pointer"
              />
              隐藏全局元素
            </label>
            <div className="flex items-center gap-2 text-2xs text-gray-500">
              <span className="w-16 shrink-0">自定义比例:</span>
              <select value={slide.overrideAspectRatio || ''}
                onChange={e => onUpdateOverride?.({ overrideAspectRatio: e.target.value || undefined })}
                className="flex-1 px-2 py-1 border border-gray-200 rounded outline-none bg-white text-2xs"
              >
                <option value="">使用全局</option>
                <option value="16:9">16:9</option>
                <option value="4:3">4:3</option>
                <option value="1:1">1:1</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 添加元素按钮 */}
      <div className="px-4 py-2 border-t border-gray-200 bg-white shrink-0 relative">
        <button onClick={() => setShowAddMenu(!showAddMenu)}
          className="w-full py-1.5 text-xs bg-blue-50 text-blue-600 rounded border border-blue-200 cursor-pointer hover:bg-blue-100 font-medium"
        >+ 添加元素</button>
        {showAddMenu && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setShowAddMenu(false)} />
            <div className="absolute bottom-full left-4 right-4 mb-1 bg-white rounded-lg border border-gray-200 shadow-xl z-20 p-1 grid grid-cols-2 gap-0.5">
              {ELEMENT_TYPE_OPTIONS.map(opt => (
                <button key={opt.value} onClick={() => { addElement(opt.value); setShowAddMenu(false); }}
                  className="px-2 py-1.5 text-xs text-left hover:bg-blue-50 rounded border-none cursor-pointer text-gray-700"
                >{opt.label}</button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 图片放大灯箱 */}
      {lightboxImage && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh] flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <img src={`data:image/png;base64,${lightboxImage}`} alt="放大预览" className="max-w-full max-h-[80vh] rounded-lg shadow-2xl" />
            <div className="flex gap-2 mt-3">
              <button onClick={() => setLightboxImage(null)}
                className="px-4 py-1.5 text-xs bg-white/20 text-white rounded border border-white/30 cursor-pointer hover:bg-white/30"
              >关闭</button>
              <button onClick={() => downloadBase64Image(lightboxImage, `slide_${slideIndex + 1}.png`)}
                className="px-4 py-1.5 text-xs bg-blue-600 text-white rounded border-none cursor-pointer hover:bg-blue-700"
              >⬇ 下载</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
